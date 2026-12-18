"""여러 화면을 한 장으로 붙여 눈으로 비교한다. 사용: python qa/sheet.py 결과.png 화면1 화면2 ..."""
import sys
import tempfile
from pathlib import Path
from PIL import Image
report = Path(tempfile.gettempdir()) / 'tarago-qa'
images = [Image.open(report / f'{name}.png').convert('RGB') for name in sys.argv[2:]]
images = [image.resize((402, round(image.height * 402 / image.width))) for image in images]
sheet = Image.new('RGB', (414 * len(images), max(image.height for image in images)), 'black')
for index, image in enumerate(images): sheet.paste(image, (414 * index, 0))
sheet.save(sys.argv[1])
