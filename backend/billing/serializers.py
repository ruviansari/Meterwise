from rest_framework import serializers

from .calculations import CalculationError, calculate_bill
from .models import Bill, PropertySettings


class CalculationSerializer(serializers.Serializer):
    previous_reading = serializers.DecimalField(max_digits=14, decimal_places=3)
    current_reading = serializers.DecimalField(max_digits=14, decimal_places=3)
    rate_per_unit = serializers.DecimalField(max_digits=10, decimal_places=4)
    readings_confirmed = serializers.BooleanField()

    def validate(self, attrs):
        if not attrs['readings_confirmed']:
            raise serializers.ValidationError(
                {'readings_confirmed': 'Review and confirm both readings before calculating.'}
            )
        try:
            return calculate_bill(
                attrs['previous_reading'],
                attrs['current_reading'],
                attrs['rate_per_unit'],
            )
        except CalculationError as error:
            raise serializers.ValidationError({'detail': str(error)}) from error


class PropertySettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = PropertySettings
        fields = ['pg_name', 'default_rate']

    def validate_pg_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Property name cannot be empty.')
        return value

    def validate_default_rate(self, value):
        if value <= 0:
            raise serializers.ValidationError('Rate per unit must be greater than zero.')
        return value


class BillSerializer(serializers.ModelSerializer):
    billing_month_label = serializers.SerializerMethodField()
    readings_confirmed = serializers.BooleanField(write_only=True)

    class Meta:
        model = Bill
        fields = [
            'id',
            'pg_name',
            'room_number',
            'tenant_name',
            'billing_month',
            'billing_month_label',
            'bill_date',
            'previous_reading',
            'current_reading',
            'units_consumed',
            'rate_per_unit',
            'total_amount',
            'previous_image',
            'current_image',
            'readings_confirmed',
            'created_at',
        ]
        read_only_fields = [
            'id',
            'bill_date',
            'units_consumed',
            'total_amount',
            'created_at',
        ]

    def get_billing_month_label(self, bill):
        return bill.billing_month.strftime('%B %Y')

    def validate_pg_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Property name cannot be empty.')
        return value

    def validate_room_number(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Room number cannot be empty.')
        return value

    def validate_tenant_name(self, value):
        return value.strip()

    def validate(self, attrs):
        if not attrs.pop('readings_confirmed'):
            raise serializers.ValidationError(
                {'readings_confirmed': 'Review and confirm both readings before saving.'}
            )
        for field in ('previous_image', 'current_image'):
            image = attrs.get(field)
            if image and image.size > 10 * 1024 * 1024:
                raise serializers.ValidationError({field: 'Meter images must be 10 MB or smaller.'})
        try:
            attrs.update(calculate_bill(
                attrs['previous_reading'],
                attrs['current_reading'],
                attrs['rate_per_unit'],
            ))
        except CalculationError as error:
            raise serializers.ValidationError({'detail': str(error)}) from error
        return attrs


class OCRUploadSerializer(serializers.Serializer):
    image = serializers.ImageField()

    def validate_image(self, image):
        if image.size > 10 * 1024 * 1024:
            raise serializers.ValidationError('Meter images must be 10 MB or smaller.')
        return image
