from io import BytesIO
from pathlib import Path

from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils.html import escape
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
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
    def delete(self, request, bill_id):
        bill = get_object_or_404(Bill, pk=bill_id)
        for image_field in (bill.previous_image, bill.current_image):
            if image_field:
                image_field.delete(save=False)
        bill.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def _receipt_image(image_field, label, styles):
    if not image_field:
        return []
    image_path = Path(image_field.path)
    if not image_path.is_file():
        return []
    return [
        Paragraph(escape(label), styles['Heading3']),
        Image(str(image_path), width=76 * mm, height=48 * mm, kind='proportional'),
        Spacer(1, 5 * mm),
    ]


class BillReceiptView(APIView):
    def get(self, request, bill_id):
        bill = get_object_or_404(Bill, pk=bill_id)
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
            Spacer(1, 8 * mm),
            Paragraph('Meter photographs', styles['Heading2']),
        ])
        story.extend(_receipt_image(bill.previous_image, 'Previous month', styles))
        story.extend(_receipt_image(bill.current_image, 'Current month', styles))
        story.append(Paragraph('Thank you. Please retain this receipt for your records.', styles['Normal']))
        document.build(story)
        response = HttpResponse(buffer.getvalue(), content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="electricity-receipt-{bill.pk}.pdf"'
        return response
