from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models


class PropertySettings(models.Model):
    pg_name = models.CharField(max_length=120, default='Maple House PG')
    default_rate = models.DecimalField(
        max_digits=10,
        decimal_places=4,
        default=Decimal('8.0000'),
        validators=[MinValueValidator(Decimal('0.0001'))],
    )

    class Meta:
        verbose_name = 'property settings'
        verbose_name_plural = 'property settings'

    def __str__(self):
        return self.pg_name


class Bill(models.Model):
    pg_name = models.CharField(max_length=120)
    room_number = models.CharField(max_length=30)
    tenant_name = models.CharField(max_length=120, blank=True)
    billing_month = models.DateField()
    bill_date = models.DateField(auto_now_add=True)
    previous_reading = models.DecimalField(max_digits=14, decimal_places=3)
    current_reading = models.DecimalField(max_digits=14, decimal_places=3)
    units_consumed = models.DecimalField(max_digits=14, decimal_places=3)
    rate_per_unit = models.DecimalField(max_digits=10, decimal_places=4)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2)
    previous_image = models.ImageField(upload_to='meter_readings/%Y/%m/', blank=True)
    current_image = models.ImageField(upload_to='meter_readings/%Y/%m/', blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-billing_month', '-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['room_number', 'billing_month'],
                name='unique_room_billing_month',
            ),
        ]

    def __str__(self):
        return f'{self.pg_name} · Room {self.room_number} · {self.billing_month:%B %Y}'
