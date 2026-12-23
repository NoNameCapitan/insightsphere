# Предмети послуг

Дев'ять предметів у `public/props` змодельовано кодом у `props.py` (Blender, модуль `bpy`) і відрендерено одним світлом. Це не згенеровані зображення.

    python -m venv env && env/bin/pip install bpy pillow numpy
    ./run.sh                       # 13 ракурсів кожного предмета у fin/
    env/bin/python pack.py fin ../../public/props
