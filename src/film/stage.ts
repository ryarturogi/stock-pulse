import type { Grid } from './grid'
import type { Era, Scene } from './settings'
import { DEVELOP, DOWN, FULL, LIGHT, SCREEN_FRAGMENT, SCREEN_VERTEX, UP } from './shaders'

export const LIGHTS = ['key', 'practical', 'screens', 'alarm', 'sun', 'mask'] as const
const SKY = ['key', 'sun', 'practical', 'mask'] as const

export type Screen = { index: number; grid: Grid; floats?: boolean }
export type Bay = { bay: number; point: [number, number] }
/** Where the lever is in the picture, and how many positions it has. */
export type Lever = { lever: [number, number, number, number]; steps: number }
type Color = [number, number, number]

/** Everything that changes from one frame to the next. */
export type Frame = {
  time: number
  number: number
  view: [number, number, number, number]
  eye: [number, number]
  body: [number, number]
  key: number
  practical: number
  screens: number
  alarm: number
  sun: number
  sunrise: number
  sky: [number, number, number, number]
  skyPower: number
  spill: Color
  bays: number[] | null
  /** From 0 (low) to 1 (high). */
  lever: number
  jump: number
  flash: number
  noisy: number
}

export type Stock = {
  exposure: number
  grain: number
  fringe: number
  contrast: number
  saturation: number
  shadows: Color
  lights: Color
  sunColor: Color
  picture: number
}

type Program = { program: WebGLProgram; at: (name: string) => WebGLUniformLocation | null }
type Target = { texture: WebGLTexture; frame: WebGLFramebuffer; width: number; height: number }

const GLOWS = 6
const NOWHERE: Lever['lever'] = [0, 0, 1, 1]

export class Stage {
  private readonly gl: WebGL2RenderingContext
  private readonly programs: Record<'screen' | 'light' | 'down' | 'up' | 'develop', Program>
  private plates: WebGLTexture[] = []
  private skies: WebGLTexture[] = []
  private lever: (Lever & { texture: WebGLTexture }) | null = null
  private readonly drawing: WebGLTexture
  private readonly buffer: WebGLBuffer
  private readonly corners: WebGLVertexArrayObject
  private corner = 0
  private targets: { pictures: Target; scene: Target; glows: Target[] } | null = null
  private readonly halfFloat: boolean

  /** Throws when the browser cannot draw the film. */
  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    })
    if (!gl) throw new Error('This browser has no WebGL 2')
    this.gl = gl
    this.halfFloat = Boolean(
      gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'),
    )
    this.programs = {
      screen: this.program(SCREEN_VERTEX, SCREEN_FRAGMENT),
      light: this.program(FULL, LIGHT),
      down: this.program(FULL, DOWN),
      up: this.program(FULL, UP),
      develop: this.program(FULL, DEVELOP),
    }
    this.drawing = this.texture()
    this.buffer = gl.createBuffer()
    this.corners = gl.createVertexArray()
    gl.bindVertexArray(this.corners)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8)
    gl.bindVertexArray(null)
  }

  /** Loads the lights of a scene. The scene before stays until the new one is complete. */
  async load(
    scene: Scene,
    era: Era,
    width: number,
    lever: Lever | undefined,
    signal: AbortSignal,
  ): Promise<void> {
    const plates = await this.images(
      [
        ...LIGHTS.map((light) => fileOf(scene, era, light, width)),
        ...(lever ? [`/film/${scene}-${era}/lever.avif`] : []),
      ],
      signal,
    )
    for (const texture of this.plates) this.gl.deleteTexture(texture)
    if (this.lever) this.gl.deleteTexture(this.lever.texture)
    const texture = plates[LIGHTS.length]
    this.lever = lever && texture ? { ...lever, texture } : null
    this.plates = plates.slice(0, LIGHTS.length)
  }

  async loadSky(era: Era, width: number, signal: AbortSignal): Promise<void> {
    const skies = await this.images(
      SKY.map((light) => fileOf('sky', era, light, width)),
      signal,
    )
    for (const texture of this.skies) this.gl.deleteTexture(texture)
    this.skies = skies
  }

  /** Puts the grids of the screens in the card. `places` says which part of the drawing goes in each one. */
  setScreens(screens: Screen[], places: [number, number, number, number][]): void {
    const points: number[] = []
    screens.forEach(({ grid }, n) => {
      const [left, top, width, height] = places[n] ?? [0, 0, 0, 0]
      const rows = grid.length - 1
      const columns = (grid[0]?.length ?? 1) - 1
      const add = (j: number, i: number) => {
        const [x, y] = grid[j]?.[i] ?? [0, 0]
        points.push(x, y, left + (i / columns) * width, top + (1 - j / rows) * height)
      }
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < columns; i++) {
          add(j, i)
          add(j, i + 1)
          add(j + 1, i)
          add(j + 1, i)
          add(j, i + 1)
          add(j + 1, i + 1)
        }
      }
    })
    this.corner = points.length / 4
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buffer)
    this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(points), this.gl.STATIC_DRAW)
  }

  setDrawing(source: HTMLCanvasElement): void {
    const { gl } = this
    gl.bindTexture(gl.TEXTURE_2D, this.drawing)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  }

  get isReady(): boolean {
    return this.plates.length > 0 && this.skies.length > 0
  }

  draw(frame: Frame, stock: Stock, floats: boolean): void {
    const { gl, canvas } = this
    if (!this.isReady || canvas.width === 0 || canvas.height === 0) return
    const { pictures, scene, glows } = this.sized(canvas.width, canvas.height)

    // 1. The drawings, in the place of each screen
    this.into(pictures)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    this.use(this.programs.screen, { drawing: this.drawing })
    gl.bindVertexArray(this.corners)
    gl.drawArrays(gl.TRIANGLES, 0, this.corner)
    gl.bindVertexArray(null)

    // 2. The lights
    this.into(scene)
    const { light } = this.programs
    const [key, practical, screens, alarm, sun, mask] = this.plates
    const [skyKey, skySun, skyNight, skyMask] = this.skies
    this.use(light, {
      key,
      practical,
      screens,
      alarm,
      sun,
      mask,
      pictures: pictures.texture,
      lever: this.lever?.texture,
      skyKey,
      skySun,
      skyNight,
      skyMask,
    })
    gl.uniform4f(light.at('view'), ...frame.view)
    gl.uniform2f(light.at('eye'), ...frame.eye)
    gl.uniform2f(light.at('body'), ...frame.body)
    gl.uniform3f(light.at('powers'), frame.key, frame.practical, frame.screens)
    gl.uniform2f(light.at('events'), frame.alarm, frame.sun)
    gl.uniform3f(light.at('spill'), ...frame.spill)
    gl.uniform4f(light.at('sky'), ...frame.sky)
    gl.uniform1f(light.at('skyPower'), frame.skyPower)
    gl.uniform1f(light.at('sunrise'), frame.sunrise)
    gl.uniform3f(light.at('sunColor'), ...stock.sunColor)
    gl.uniform1f(light.at('time'), frame.time)
    gl.uniform1f(light.at('jump'), frame.jump)
    gl.uniform1f(light.at('floats'), floats ? 1 : 0)
    gl.uniform1f(light.at('picturePower'), stock.picture)
    gl.uniform4f(light.at('leverPlace'), ...(this.lever?.lever ?? NOWHERE))
    const steps = this.lever?.steps ?? 0
    gl.uniform2f(light.at('leverStep'), Math.round(frame.lever * (steps - 1)), steps)
    gl.uniform1f(light.at('hasBays'), frame.bays ? 1 : 0)
    if (frame.bays) gl.uniform4fv(light.at('bays'), frame.bays)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    // 3. The glow: down to a very small picture and back, adding each size
    let source = scene
    for (const [i, glow] of glows.entries()) {
      this.into(glow)
      this.use(this.programs.down, { source: source.texture })
      gl.uniform2f(this.programs.down.at('pixel'), 1 / source.width, 1 / source.height)
      gl.uniform1f(this.programs.down.at('first'), i === 0 ? 1 : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      source = glow
    }
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    for (const glow of glows.slice(0, -1).toReversed()) {
      this.into(glow)
      this.use(this.programs.up, { source: source.texture })
      gl.uniform2f(this.programs.up.at('pixel'), 1 / source.width, 1 / source.height)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      source = glow
    }
    gl.disable(gl.BLEND)

    // 4. The film
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, canvas.width, canvas.height)
    const { develop } = this.programs
    this.use(develop, { scene: scene.texture, glow: source.texture })
    gl.uniform2f(develop.at('size'), canvas.width, canvas.height)
    gl.uniform1f(develop.at('frame'), frame.number % 997)
    gl.uniform1f(develop.at('noisy'), frame.noisy)
    gl.uniform1f(develop.at('flash'), frame.flash)
    for (const name of ['exposure', 'grain', 'fringe', 'contrast', 'saturation'] as const) {
      gl.uniform1f(develop.at(name), stock[name])
    }
    gl.uniform3f(develop.at('shadows'), ...stock.shadows)
    gl.uniform3f(develop.at('lights'), ...stock.lights)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  /** Gives the memory of the card back. */
  close(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }

  private async images(files: string[], signal: AbortSignal): Promise<WebGLTexture[]> {
    const images = await Promise.all(
      files.map(async (file) => {
        const response = await fetch(file, { signal })
        if (!response.ok) throw new Error(`${file} answered ${response.status}`)
        return createImageBitmap(await response.blob(), {
          colorSpaceConversion: 'none',
          premultiplyAlpha: 'none',
        })
      }),
    )
    signal.throwIfAborted()
    const { gl } = this
    return images.map((image) => {
      const texture = this.texture()
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
      image.close()
      return texture
    })
  }

  private texture(): WebGLTexture {
    const { gl } = this
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }

  private target(width: number, height: number, isLight: boolean): Target {
    const { gl } = this
    const texture = this.texture()
    if (isLight && this.halfFloat) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null)
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    }
    const frame = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    return { texture, frame, width, height }
  }

  private sized(width: number, height: number) {
    if (this.targets?.scene.width === width && this.targets.scene.height === height)
      return this.targets
    if (this.targets) {
      for (const { texture, frame } of [
        this.targets.pictures,
        this.targets.scene,
        ...this.targets.glows,
      ]) {
        this.gl.deleteTexture(texture)
        this.gl.deleteFramebuffer(frame)
      }
    }
    this.targets = {
      pictures: this.target(2048, 1152, false),
      scene: this.target(width, height, true),
      glows: Array.from({ length: GLOWS }, (_, i) =>
        this.target(Math.max(1, width >> (i + 1)), Math.max(1, height >> (i + 1)), true),
      ),
    }
    return this.targets
  }

  private into({ frame, width, height }: Target): void {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, frame)
    this.gl.viewport(0, 0, width, height)
  }

  private use({ program, at }: Program, textures: Record<string, WebGLTexture | undefined>): void {
    const { gl } = this
    // biome-ignore lint/correctness/useHookAtTopLevel: this is WebGL and not React
    gl.useProgram(program)
    Object.entries(textures).forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, texture ?? null)
      gl.uniform1i(at(name), unit)
    })
    gl.activeTexture(gl.TEXTURE0)
  }

  private program(vertex: string, fragment: string): Program {
    const { gl } = this
    const program = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)
      if (!shader) throw new Error('The graphics card is not available')
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader) ?? 'A shader did not compile')
      }
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? 'A program did not link')
    }
    const places = new Map<string, WebGLUniformLocation | null>()
    return {
      program,
      at: (name) => {
        if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name))
        return places.get(name) ?? null
      },
    }
  }
}

export function fileOf(scene: Scene | 'sky', era: Era, part: string, width: number): string {
  return `/film/${scene}-${era}/${part}-${width}.avif`
}
