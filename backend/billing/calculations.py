from decimal import Decimal, InvalidOperation, ROUND_HALF_UP


class CalculationError(ValueError):
    pass


def calculate_bill(previous_reading, current_reading, rate_per_unit):
    try:
        previous = Decimal(str(previous_reading))
        current = Decimal(str(current_reading))
        rate = Decimal(str(rate_per_unit))
    except (InvalidOperation, TypeError, ValueError) as error:
        raise CalculationError('Enter valid decimal readings and a unit rate.') from error

    if not all(value.is_finite() for value in (previous, current, rate)):
        raise CalculationError('Readings and unit rate must be finite numbers.')
    if previous < 0 or current < 0:
        raise CalculationError('Meter readings cannot be negative.')
    if current < previous:
        raise CalculationError('Current reading cannot be less than previous reading.')
    if rate <= 0:
        raise CalculationError('Rate per unit must be greater than zero.')

    units = current - previous
    amount = (units * rate).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    return {
        'previous_reading': previous,
        'current_reading': current,
        'units_consumed': units,
        'rate_per_unit': rate,
        'total_amount': amount,
    }
