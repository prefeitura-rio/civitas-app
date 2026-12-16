import { createHash } from 'node:crypto'
import { relative } from 'node:path'

/**
 * Nomes de classe dos CSS Modules que mudam a cada build de produção (CVT-214).
 *
 * O Next gera `arquivo_classe__hash` com um hash do caminho e da classe, igual em
 * todo build. Scrapers de DOM se apoiam nesses nomes. Aqui o nome vira opaco
 * (sem arquivo nem classe, para `[class*="parecerItem"]` não funcionar) e o hash
 * leva o `buildId`, que é o mesmo nas compilações de servidor e de cliente de um
 * build: o HTML renderizado no servidor continua batendo com o CSS.
 */
export function createVolatileLocalIdent(buildId) {
  return function getVolatileLocalIdent(context, _localIdentName, exportName) {
    const relativePath = relative(
      context.rootContext,
      context.resourcePath,
    ).replace(/\\+/g, '/')
    const hash = createHash('sha256')
      .update(`${buildId}:${relativePath}#${exportName}`)
      .digest('base64url')
      .slice(0, 10)
    return `c${hash}`
  }
}

/**
 * Troca o `getLocalIdent` dos CSS Modules da aplicação, preservando o next/font.
 * As fontes compartilham o target.css e dependem do hash gerado pelo font loader
 * para distinguir famílias e opções; usar só o caminho causaria colisões.
 * Falha se não achar nenhum: uma mudança interna do Next não pode desligar a
 * medida sem ninguém perceber.
 */
export function applyVolatileCssModuleNames(config, buildId) {
  const getLocalIdent = createVolatileLocalIdent(buildId)
  let replaced = 0

  const visit = (rule) => {
    if (!rule || typeof rule !== 'object') return
    if (Array.isArray(rule)) {
      rule.forEach(visit)
      return
    }
    const modules = rule.options?.modules
    if (
      typeof rule.loader === 'string' &&
      rule.loader.includes('css-loader') &&
      !rule.options.fontLoader &&
      modules &&
      typeof modules === 'object' &&
      typeof modules.getLocalIdent === 'function'
    ) {
      modules.getLocalIdent = getLocalIdent
      replaced += 1
    }
    visit(rule.oneOf)
    visit(rule.rules)
    visit(rule.use)
  }

  visit(config.module?.rules)

  if (replaced === 0) {
    throw new Error(
      'CSS Modules: nenhum css-loader encontrado para trocar o getLocalIdent. ' +
        'Confira volatile-css-modules.mjs depois de atualizar o Next.',
    )
  }

  return replaced
}
