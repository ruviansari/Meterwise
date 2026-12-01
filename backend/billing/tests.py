from decimal import Decimal
from io import BytesIO
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from PIL import Image
from rest_framework.test import APIClient

from .ocr import extract_meter_reading


class BillingAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def calculate(self, previous, current, rate, confirmed=True):
        return self.client.post(
            '/api/calculate/',
            {
                'previous_reading': previous,
                'current_reading': current,
                'rate_per_unit': rate,
                'readings_confirmed': confirmed,
            },
            format='json',
        )

    def test_calculates_expected_whole_unit_bill(self):
        response = self.calculate('1000', '1100', '8')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['units_consumed'], Decimal('100.000'))
        self.assertEqual(response.data['total_amount'], Decimal('800.00'))

    def test_calculates_decimal_readings_and_rounds_amount(self):
        response = self.calculate('100.125', '111.375', '8.5')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['units_consumed'], Decimal('11.250'))
        self.assertEqual(response.data['total_amount'], Decimal('95.63'))

    def test_uses_each_updated_rate_for_calculation(self):
        for rate, expected_amount in [('11', '1100.00'), ('10', '1000.00')]:
            with self.subTest(rate=rate):
                response = self.calculate('1000', '1100', rate)

                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.data['rate_per_unit'], Decimal(rate))
                self.assertEqual(response.data['total_amount'], Decimal(expected_amount))

    def test_rejects_invalid_values_and_unconfirmed_readings(self):
        invalid_inputs = [
            ('1100', '1000', '8', True),
            ('-1', '1000', '8', True),
            ('100', '110', '0', True),
            ('', '110', '8', True),
            ('100', '110', '8', False),
        ]
        for previous, current, rate, confirmed in invalid_inputs:
            with self.subTest(previous=previous, current=current, rate=rate, confirmed=confirmed):
                response = self.calculate(previous, current, rate, confirmed)
                self.assertEqual(response.status_code, 400)

    def test_saves_lists_downloads_receipt_and_deletes_bill(self):
        payload = {
            'pg_name': 'Maple House PG',
            'room_number': '204',
            'tenant_name': 'Asha',
            'billing_month': '2026-03-01',
            'previous_reading': '1000',
            'current_reading': '1100',
            'rate_per_unit': '8',
            'readings_confirmed': 'true',
        }
        created = self.client.post('/api/bills/', payload, format='multipart')

        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual(created.data['units_consumed'], '100.000')
        self.assertEqual(created.data['total_amount'], '800.00')

        history = self.client.get('/api/bills/')
        self.assertEqual(history.status_code, 200)
        self.assertEqual(len(history.data), 1)
        self.assertEqual(history.data[0]['billing_month_label'], 'March 2026')

        receipt = self.client.get(f"/api/bills/{created.data['id']}/receipt/")
        self.assertEqual(receipt.status_code, 200)
        self.assertEqual(receipt['Content-Type'], 'application/pdf')
        self.assertTrue(receipt.content.startswith(b'%PDF-'))

        deleted = self.client.delete(f"/api/bills/{created.data['id']}/")
        self.assertEqual(deleted.status_code, 204)
        self.assertEqual(self.client.get('/api/bills/').data, [])

    def test_receipt_includes_uploaded_meter_image(self):
        image_bytes = BytesIO()
        Image.new('RGB', (160, 90), color='white').save(image_bytes, format='PNG')

        with TemporaryDirectory() as media_root:
            with override_settings(MEDIA_ROOT=media_root):
                upload = SimpleUploadedFile(
                    'previous-meter.png',
                    image_bytes.getvalue(),
                    content_type='image/png',
                )
                created = self.client.post(
                    '/api/bills/',
                    {
                        'pg_name': 'Maple House PG',
                        'room_number': '205',
                        'billing_month': '2026-04-01',
                        'previous_reading': '500',
                        'current_reading': '550',
                        'rate_per_unit': '8',
                        'readings_confirmed': 'true',
                        'previous_image': upload,
                    },
                    format='multipart',
                )

                self.assertEqual(created.status_code, 201, created.data)
                receipt = self.client.get(f"/api/bills/{created.data['id']}/receipt/")
                self.assertEqual(receipt.status_code, 200)
                self.assertTrue(receipt.content.startswith(b'%PDF-'))
                self.assertGreater(len(receipt.content), 2500)

    def test_updates_rate_and_property_settings(self):
        response = self.client.patch(
            '/api/settings/',
            {'pg_name': 'New House', 'default_rate': '9.25'},
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['pg_name'], 'New House')
        self.assertEqual(response.data['default_rate'], '9.2500')

        invalid = self.client.patch(
            '/api/settings/',
            {'default_rate': '0'},
            format='json',
        )
        self.assertEqual(invalid.status_code, 400)

    @patch(
        'billing.views.extract_meter_reading',
        return_value={
            'suggestion': None,
            'confidence': 0,
            'candidates': [],
            'requires_review': True,
            'message': 'No text was detected. Enter the meter reading manually.',
        },
    )
    def test_ocr_failure_is_reported_for_manual_entry(self, extract_reading):
        image_bytes = BytesIO()
        Image.new('RGB', (4, 4), color='white').save(image_bytes, format='PNG')
        image = SimpleUploadedFile(
            'meter.png',
            image_bytes.getvalue(),
            content_type='image/png',
        )
        response = self.client.post('/api/ocr/', {'image': image}, format='multipart')

        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.data['suggestion'])
        self.assertTrue(response.data['requires_review'])
        self.assertIn('manually', response.data['message'])
        extract_reading.assert_called_once()

    def test_ocr_rejects_non_image_upload(self):
        text = SimpleUploadedFile('not-an-image.txt', b'not an image', content_type='text/plain')
        response = self.client.post('/api/ocr/', {'image': text}, format='multipart')

        self.assertEqual(response.status_code, 400)

    @patch('billing.ocr.get_engine')
    def test_ocr_ignores_number_next_to_serial_label(self, get_engine):
        image_bytes = BytesIO()
        Image.new('RGB', (480, 240), color='white').save(image_bytes, format='PNG')
        get_engine.return_value.return_value = (
            [
                ([[40, 45], [185, 45], [185, 90], [40, 90]], '01823', 0.97),
                ([[40, 180], [150, 180], [150, 200], [40, 200]], 'Serial No', 0.99),
                ([[165, 180], [300, 180], [300, 200], [165, 200]], '89277134', 0.99),
            ],
            [],
        )
        upload = SimpleUploadedFile('meter.png', image_bytes.getvalue(), content_type='image/png')

        result = extract_meter_reading(upload)

        self.assertEqual(result['suggestion'], '01823')
        self.assertTrue(result['requires_review'])
        self.assertEqual([item['reading'] for item in result['candidates']], ['01823'])

    @patch('billing.ocr.get_engine')
    def test_ocr_with_low_confidence_requires_manual_entry(self, get_engine):
        image_bytes = BytesIO()
        Image.new('RGB', (480, 240), color='white').save(image_bytes, format='PNG')
        get_engine.return_value.return_value = (
            [([[40, 45], [185, 45], [185, 90], [40, 90]], '01823', 0.31)],
            [],
        )
        upload = SimpleUploadedFile('unclear-meter.png', image_bytes.getvalue(), content_type='image/png')

        result = extract_meter_reading(upload)

        self.assertIsNone(result['suggestion'])
        self.assertTrue(result['requires_review'])
        self.assertIn('confidence is low', result['message'])
