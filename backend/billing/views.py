from io import BytesIO
from pathlib import Path

from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.html import escape
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from .models import Bill, PropertySettings
from .ocr import extract_meter_reading
from .serializers import (
    BillSerializer,
    CalculationSerializer,
    OCRUploadSerializer,
    PropertySettingsSerializer,
)


class CalculationView(APIView):
    def post(self, request):
        serializer = CalculationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data)


class OCRView(APIView):
    def post(self, request):
        serializer = OCRUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            result = extract_meter_reading(serializer.validated_data['image'])
        except ValueError as error:
            return Response({'detail': str(error)}, status=status.HTTP_400_BAD_REQUEST)
        except (OSError, RuntimeError) as error:
            return Response(
                {'detail': f'OCR engine could not process this image: {error}'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response(result)


class PropertySettingsView(APIView):
    def get_object(self):
        settings, _ = PropertySettings.objects.get_or_create(pk=1)
        return settings

    def get(self, request):
        return Response(PropertySettingsSerializer(self.get_object()).data)

    def patch(self, request):
        settings = self.get_object()
        serializer = PropertySettingsSerializer(settings, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class BillListCreateView(APIView):
    def get(self, request):
        serializer = BillSerializer(Bill.objects.all(), many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = BillSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        bill = serializer.save()
        return Response(BillSerializer(bill).data, status=status.HTTP_201_CREATED)


class BillDetailView(APIView):
    def put(self, request, bill_id):
        bill = get_object_or_404(Bill, pk=bill_id)
        old_image_names = {
            field: getattr(bill, field).name
            for field in ('previous_image', 'current_image')
            if getattr(bill, field)
        }
        serializer = BillSerializer(bill, data=request.data)
        serializer.is_valid(raise_exception=True)
        updated_bill = serializer.save()

        for field, old_name in old_image_names.items():
            new_image = getattr(updated_bill, field)
            if new_image and new_image.name != old_name:
                if not Bill.objects.filter(**{field: old_name}).exclude(pk=updated_bill.pk).exists():
                    new_image.storage.delete(old_name)

        return Response(BillSerializer(updated_bill).data)

    def delete(self, request, bill_id):
        bill = get_object_or_404(Bill, pk=bill_id)
        for image_field in (bill.previous_image, bill.current_image):
            if image_field:
                image_field.delete(save=False)
        bill.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def _receipt_image(image_field, label, styles):
    if not image_field:
        return None
    try:
        image_path = Path(image_field.path)
    except (AttributeError, NotImplementedError, ValueError):
        image_field.seek(0)
        image_source = BytesIO(image_field.read())
        image_field.seek(0)
    else:
        if not image_path.is_file():
            return None
        image_source = str(image_path)
    return [
        Paragraph(escape(label), styles['MeterPhotoLabel']),
        Image(image_source, width=64 * mm, height=38 * mm, kind='proportional'),
    ]


def _receipt_pdf_response(bill, meter_images=None, inline=False):
    buffer = BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=20 * mm,
        leftMargin=20 * mm,
        topMargin=20 * mm,
        bottomMargin=20 * mm,
        title=f'Electricity receipt - Room {bill.room_number}',
    )
    styles = getSampleStyleSheet()
    styles['Title'].textColor = colors.HexColor('#303858')
    styles['Normal'].textColor = colors.HexColor('#505563')
    styles.add(ParagraphStyle(
        name='MeterPhotoLabel',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9,
        textColor=colors.HexColor('#34555a'),
        spaceAfter=2 * mm,
    ))
    story = [
        Paragraph('ELECTRICITY BILL', styles['Title']),
        Paragraph(escape(bill.pg_name), styles['Heading2']),
        Paragraph(f'Room {escape(bill.room_number)}', styles['Normal']),
    ]
    if bill.tenant_name:
        story.append(Paragraph(f'Tenant: {escape(bill.tenant_name)}', styles['Normal']))
    story.extend([
        Spacer(1, 8 * mm),
        Table(
            [
                ['Billing month', bill.billing_month.strftime('%B %Y')],
                ['Bill date', bill.bill_date.strftime('%d %B %Y')],
                ['Previous reading', f'{bill.previous_reading} kWh'],
                ['Current reading', f'{bill.current_reading} kWh'],
                ['Units consumed', f'{bill.units_consumed} kWh'],
                ['Rate per unit', f'INR {bill.rate_per_unit}'],
                ['TOTAL ELECTRICITY AMOUNT', f'INR {bill.total_amount:.2f}'],
            ],
            colWidths=[90 * mm, 75 * mm],
            style=TableStyle([
                ('BACKGROUND', (0, 0), (-1, -2), colors.HexColor('#f6f7fb')),
                ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#eef0fc')),
                ('TEXTCOLOR', (0, 0), (-1, -1), colors.HexColor('#303858')),
                ('FONTNAME', (0, 0), (-1, -2), 'Helvetica'),
                ('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, -1), 10),
                ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('LEFTPADDING', (0, 0), (-1, -1), 10),
                ('RIGHTPADDING', (0, 0), (-1, -1), 10),
                ('TOPPADDING', (0, 0), (-1, -1), 9),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 9),
                ('LINEBELOW', (0, 0), (-1, -2), .4, colors.HexColor('#e3e5ec')),
            ]),
        ),
    ])
    if meter_images is None:
        meter_images = (bill.previous_image, bill.current_image)
    photo_cells = [
        _receipt_image(meter_images[0], 'Previous month meter', styles),
        _receipt_image(meter_images[1], 'Current month meter', styles),
    ]
    if any(photo_cells):
        story.extend([
            Spacer(1, 6 * mm),
            Paragraph('Meter photographs', styles['Heading2']),
            Spacer(1, 2 * mm),
            Table(
                [[cell or Paragraph('Photo not attached', styles['Normal']) for cell in photo_cells]],
                colWidths=[82 * mm, 82 * mm],
                style=TableStyle([
                    ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#f6f9f8')),
                    ('BOX', (0, 0), (-1, -1), .5, colors.HexColor('#dce7e5')),
                    ('INNERGRID', (0, 0), (-1, -1), .5, colors.HexColor('#dce7e5')),
                    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                    ('LEFTPADDING', (0, 0), (-1, -1), 7),
                    ('RIGHTPADDING', (0, 0), (-1, -1), 7),
                    ('TOPPADDING', (0, 0), (-1, -1), 7),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 7),
                ]),
            ),
        ])
    story.append(Paragraph('Thank you. Please retain this receipt for your records.', styles['Normal']))
    document.build(story)
    response = HttpResponse(buffer.getvalue(), content_type='application/pdf')
    bill_id = bill.pk or 'preview'
    disposition = 'inline' if inline else 'attachment'
    response['Content-Disposition'] = f'{disposition}; filename="electricity-receipt-{bill_id}.pdf"'
    return response


class BillReceiptView(APIView):
    def get(self, request, bill_id):
        bill = get_object_or_404(Bill, pk=bill_id)
        return _receipt_pdf_response(bill, inline=request.query_params.get('inline') == '1')


class ReceiptPreviewView(APIView):
    def post(self, request):
        serializer = BillSerializer(data=request.data, validators=[])
        serializer.is_valid(raise_exception=True)
        bill = Bill(**serializer.validated_data)
        bill.bill_date = timezone.localdate()
        return _receipt_pdf_response(
            bill,
            (
                serializer.validated_data.get('previous_image'),
                serializer.validated_data.get('current_image'),
            ),
            inline=True,
        )
