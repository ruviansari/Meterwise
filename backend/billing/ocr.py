import re
from functools import lru_cache
from io import BytesIO

from PIL import Image, UnidentifiedImageError


LABEL_PATTERN = re.compile(
    r'\b(serial|consumer|account|customer|service|meter\s*(?:no|number|id)|'
    r'mtr\s*(?:no|number|id)|phone|mobile|id\s*no)\b',
    re.IGNORECASE,
)
NUMBER_PATTERN = re.compile(r'^\d{1,9}(?:[.,]\d{1,3})?$')
MIN_CONFIDENCE = 0.55


@lru_cache(maxsize=1)
def get_engine():
    from rapidocr_onnxruntime import RapidOCR

    return RapidOCR()


def _coordinates(box):
    points = [(float(point[0]), float(point[1])) for point in box]
    return (
        sum(point[0] for point in points) / len(points),
        sum(point[1] for point in points) / len(points),
    )


def extract_meter_reading(image_file):
    image_bytes = image_file.read()
    if not image_bytes:
        raise ValueError('The uploaded image is empty.')
    try:
        with Image.open(BytesIO(image_bytes)) as image:
            image.verify()
            width, height = image.size
    except (UnidentifiedImageError, OSError) as error:
        raise ValueError('Upload a valid JPG, PNG, or other supported image.') from error

    results, _ = get_engine()(image_bytes)
    if not results:
        return {
            'suggestion': None,
            'confidence': 0,
            'candidates': [],
            'requires_review': True,
            'message': 'No text was detected. Enter the meter reading manually.',
        }

    lines = []
    for result in results:
        box, text, confidence = result
        x, y = _coordinates(box)
        lines.append({
            'text': str(text).strip(),
            'confidence': float(confidence),
            'x': x,
            'y': y,
            'height': max(float(point[1]) for point in box) - min(float(point[1]) for point in box),
        })

    candidates = []
    for line in lines:
        normalized = line['text'].replace(' ', '')
        if re.fullmatch(r'\d{1,3}(?:,\d{3})+(?:\.\d+)?', normalized):
            normalized = normalized.replace(',', '')
        elif re.fullmatch(r'\d+,\d{1,3}', normalized):
            normalized = normalized.replace(',', '.')
        if not NUMBER_PATTERN.fullmatch(normalized):
            continue
        height = max(line['height'], 1)
        near_label = any(
            LABEL_PATTERN.search(other['text'])
            and abs(line['y'] - other['y']) <= height * 2.2
            and abs(line['x'] - other['x']) <= width * 0.65
            for other in lines
        )
        if near_label:
            continue
        reading = normalized.rstrip('.')
        if reading.count('.') > 1:
            continue
        score = line['confidence']
        candidates.append({
            'reading': reading,
            'confidence': round(line['confidence'], 4),
            'position': {'x': round(line['x'] / width, 3), 'y': round(line['y'] / height, 3)},
            'score': score,
        })

    candidates.sort(key=lambda candidate: candidate['score'], reverse=True)
    unique = []
    seen = set()
    for candidate in candidates:
        if candidate['reading'] not in seen:
            unique.append(candidate)
            seen.add(candidate['reading'])

    if not unique:
        return {
            'suggestion': None,
            'confidence': 0,
            'candidates': [],
            'requires_review': True,
            'message': 'No clear meter reading was found. Enter the reading manually.',
        }

    top = unique[0]
    ambiguous = len(unique) > 1 and top['score'] - unique[1]['score'] < 0.08
    reliable = top['confidence'] >= MIN_CONFIDENCE and not ambiguous
    return {
        'suggestion': top['reading'] if reliable else None,
        'confidence': top['confidence'],
        'candidates': [
            {'reading': candidate['reading'], 'confidence': candidate['confidence']}
            for candidate in unique[:5]
        ],
        'requires_review': True,
        'message': (
            'Review this suggestion against the meter display before billing.'
            if reliable
            else 'OCR confidence is low or multiple readings are plausible. Enter the reading manually.'
        ),
    }
