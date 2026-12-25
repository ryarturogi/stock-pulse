# The scenes of the film

Each scene is a Python script that builds a set in Blender. `render.py` renders it with one picture for each group of lights, and `pack.py` turns the result into the files in `public/film/`.

| File         | What is in it                                                  |
| ------------ | -------------------------------------------------------------- |
| `kit.py`     | Materials, buttons, screens, panels, and the look of each era  |
| `cabin.py`   | The cabin. It also renders the lever in nine positions         |
| `control.py` | The control room                                               |
| `ship.py`    | A different ship for each era. The app moves it with the price |
| `station.py` | The station, with a bay for each company                       |
| `sky.py`     | The planet of each era                                         |
| `outside.py` | Pieces of hull that the ship and the station share             |
| `space.py`   | Light in space                                                 |

## Render

You need Python 3.13 with Blender as a module, and `avifenc` and `magick` for the files.

```sh
uv venv --python 3.13 .blender
uv pip install --python .blender bpy==5.3.1

# A draft in less than a minute
.blender/bin/python film/render.py cabin 1979 out --width 1280 --samples 40

# The final files
.blender/bin/python film/render.py cabin 1979 out --width 2048 --samples 160
.blender/bin/python film/pack.py out/cabin-1979 public/film
```

`render.py` uses the graphics card of a Mac. The first time, macOS prepares its programs for about eight minutes. Add `--cpu` to work without it.

Render `sky` for an era before you pack its scenes: the still picture that visitors see first has the planet in the window.
