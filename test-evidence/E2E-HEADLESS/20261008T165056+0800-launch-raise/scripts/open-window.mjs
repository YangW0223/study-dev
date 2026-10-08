/** 只把项目窗口开出来（launch 后 disconnect、不关窗、立刻退出），用于分步协调。 */
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const ROOT = '/Users/yang/Desktop/Projects/emab/weapp'
const { readConfig, loadAutomator, DEFAULTS } = await import(pathToFileURL(`${ROOT}/scripts/e2e/env.mjs`))
const config = readConfig()

const mp = await loadAutomator().launch({
  cliPath: config.devtoolsCli,
  projectPath: config.weappDist,
  timeout: DEFAULTS.automatorTimeoutMs
})
console.log('窗口已开出，automation 端口已就绪')
mp.disconnect()
console.log('已 disconnect（窗口保留）')
execFileSync('screencapture', ['-x', '/tmp/b2/opened.png'], { timeout: 8000 })
console.log('见证截图 /tmp/b2/opened.png')
