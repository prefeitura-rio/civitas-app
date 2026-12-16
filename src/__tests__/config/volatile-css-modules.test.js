import {
  applyVolatileCssModuleNames,
  createVolatileLocalIdent,
} from '../../../volatile-css-modules.mjs'

function cssRule(getLocalIdent, fontLoader = false) {
  return {
    loader: '/next/css-loader/src/index.js',
    options: { fontLoader, modules: { getLocalIdent } },
  }
}

it.each(['className', 'variable'])(
  'preserves distinct next/font %s exports for fonts sharing target.css',
  (exportName) => {
    const nativeFontIdent = (_context, _name, name, _options, meta) =>
      `__${name}_${meta.fontFamilyHash}`
    const font = cssRule(nativeFontIdent, true)
    const component = cssRule(() => 'original-component')
    const config = {
      module: { rules: [{ oneOf: [{ use: [font] }, { use: [component] }] }] },
    }

    expect(applyVolatileCssModuleNames(config, 'build-id')).toBe(1)
    expect(font.options.modules.getLocalIdent).toBe(nativeFontIdent)
    expect(component.options.modules.getLocalIdent).not.toBe(nativeFontIdent)

    const context = {
      rootContext: '/app',
      resourcePath: '/app/node_modules/next/font/google/target.css',
    }
    const getFontIdent = font.options.modules.getLocalIdent
    const inter = getFontIdent(
      context,
      '',
      exportName,
      {},
      {
        fontFamilyHash: 'inter-hash',
      },
    )
    const mono = getFontIdent(
      context,
      '',
      exportName,
      {},
      {
        fontFamilyHash: 'mono-hash',
      },
    )
    expect(inter).toBe(`__${exportName}_inter-hash`)
    expect(mono).toBe(`__${exportName}_mono-hash`)
    expect(inter).not.toBe(mono)

    const componentContext = {
      rootContext: '/app',
      resourcePath: '/app/src/components/sidebar.module.css',
    }
    expect(
      component.options.modules.getLocalIdent(componentContext, '', 'nav'),
    ).toBe(createVolatileLocalIdent('build-id')(componentContext, '', 'nav'))
  },
)
