const { chromium } = require('playwright')
const { once } = require('node:events')
const {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
} = require('node:fs')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const assert = require('node:assert/strict')
;(async () => {
  const { reader } = await import('./07.mjs')
  const { deliver } = await import('./12.mjs')
  const { A, B, byContents } = await import('./02.mjs')
  const { pageOf, compare, save } = await import('./01.mjs')
  const dir = mkdtempSync(join(tmpdir(), 'read-'))
  const server = reader(dir)
  const browser = await chromium.launch()
  try {
    save(dir, 'before', compare(pageOf(A, 2), pageOf(B, 2)))
    await deliver(dir, 'final', () => byContents())
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    for (const width of [390, 1250]) {
      const page = await browser.newPage({
        viewport: { width, height: 780 },
      })
      await page.goto('http://127.0.0.1:' + server.address().port)
      for (const [id, num] of [
        ['before', 2],
        ['final', 5],
        ['before', 2],
      ]) {
        await page.getByText(id + '.json', { exact: true }).click()
        await page
          .getByText('已打开 ' + id + '.json', { exact: true })
          .waitFor()
        const details = page.locator('#limits p')
        assert.equal(await details.count(), id === 'final' ? 2 : 0)
        if (id === 'final') {
          assert.match(
            await page.locator('#body').textContent(),
            /3000 条笔记没超过.*5000 条.*不含操作历史/
          )
          assert.match(
            await details.last().textContent(),
            /B 2.1 第 4 页.*5000 条/
          )
        } else
          assert.equal(
            await page.locator('#body').textContent(),
            ''
          )
        await page.locator('#refs button').nth(1).click()
        await page
          .locator('#note')
          .filter({ hasText: '第 ' + num + ' 页' })
          .waitFor()
        assert.equal(
          await page.evaluate(
            () => document.body.scrollWidth <= innerWidth
          ),
          true
        )
        const download = page.waitForEvent('download')
        await page.locator('#file').click()
        const file = await download
        assert.equal(file.suggestedFilename(), id + '.json')
        assert.deepEqual(
          readFileSync(await file.path()),
          readFileSync(join(dir, id + '.json'))
        )
      }
      let release, received
      const pending = new Promise((resolve) => {
        release = resolve
      })
      const start = new Promise((resolve) => {
        received = resolve
      })
      await page.route('**/report/before.json', async (route) => {
        received()
        await pending
        await route.fulfill({ status: 503, body: '不可用' })
      })
      await page.getByText('before.json', { exact: true }).click()
      await start
      await page.getByText('final.json', { exact: true }).click()
      await page
        .getByText('已打开 final.json', { exact: true })
        .waitFor()
      const late = page.waitForResponse(
        (response) => response.status() === 503
      )
      release()
      await late
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(resolve)
            )
          )
      )
      assert.equal(
        await page.locator('#status').textContent(),
        '已打开 final.json'
      )
      await page.unroute('**/report/before.json')
      for (const fail of [false, true]) {
        const first = Promise.withResolvers()
        const open = Promise.withResolvers()
        const watched = '**/note/final.json/1?copy=*'
        await page.route(watched, async (route) => {
          first.resolve()
          await open.promise
          if (fail)
            return route.fulfill({ status: 503, body: '不可用' })
          await route.continue()
        })
        const note = page.locator('#note')
        await page.locator('#refs button').first().click()
        await first.promise
        await page.locator('#refs button').nth(1).click()
        await note.filter({ hasText: '第 5 页' }).waitFor()
        const lateNote = page.waitForResponse(
          (response) =>
            new URL(response.url()).pathname ===
            '/note/final.json/1'
        )
        open.resolve()
        const response = await lateNote
        assert.equal(response.status(), fail ? 503 : 200)
        await response.finished()
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(resolve)
              )
            )
        )
        assert.match(
          await note.textContent(),
          /产品手册 B 2.1 第 5 页/
        )
        await page.unroute(watched)
      }
      // Only replace a file on this test's private, temporary shelf.
      const current = join(dir, 'final.json')
      const original = readFileSync(current)
      const link = await page.locator('#file').getAttribute('href')
      try {
        writeFileSync(
          current,
          readFileSync(join(dir, 'before.json'))
        )
        const stale = await page.request.get(
          new URL(link, page.url()).href
        )
        assert.equal(stale.status(), 409)
        await page.locator('#refs button').nth(1).click()
        await page
          .locator('#note')
          .filter({ hasText: '文件已更换' })
          .waitFor({ timeout: 4000 })
        assert.match(
          await page.locator('#body').textContent(),
          /5000 条/
        )
      } finally {
        writeFileSync(current, original)
      }
      await page.reload()
      await page.locator('#refs button').nth(1).waitFor()
      console.log(
        width,
        '阅读、两次切换、脚注、下载字节、同名换件和刷新通过'
      )
    }
  } finally {
    await browser.close()
    server.close()
    rmSync(dir, { recursive: true, force: true })
  }
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
