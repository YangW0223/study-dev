/**
 * P2-2：首页 → 免费课程 → 学习详情 → 章节树展开 → 知识点 → 进入知识点练习。
 *
 * 首屏到详情页全程走真实点击而非拼 URL，是为了连导航守卫、参数透传和章节树展开
 * 一起覆盖。读不到元素文案，所以「哪一行是免费课程」用逐个试点 + 落地路由判定来定位，
 * 而不是匹配标题文字。
 * 章节树里的五档掌握度展示在这里只覆盖「第一个小节」这一小片（计数不变式抽在
 * `entry.mjs`），多档的真实校验在整章展开的 07。
 */
import { S, ROUTES, MASTERY_LEVELS, detailUrl } from '../selectors.mjs'
import { E2eAssertionError, E2eDataError, sleep } from '../context.mjs'
import { expectTreeMasteryInvariants, questionLanding } from '../entry.mjs'

/** 一个知识点没配题不算回归，最多再试几个 */
const MAX_POINT_TRIES = 5

export const isConfiguredCourse = (route, courseCode) =>
  route.path.includes('learn/pages/detail') && route.options.courseCode === courseCode

export default {
  id: '02-course-navigation',
  name: '课程导航主链路',
  phase: 'auth',

  async run(ctx) {
    await ctx.open(ROUTES.home)
    await ctx.expect.element(S.home.sectionTitle, { label: '首页栏目标题' })

    // 首页有内容/课程/名师等多组卡片，只有免费课程会进 learn/pages/detail；
    // 读不到文案，就逐张试点、看落地路由，命中即停。
    await ctx.tapUntil(
      S.home.card,
      async () => isConfiguredCourse(await ctx.route(), ctx.config.fixtures.navigationCourseCode),
      {
        attempts: await ctx.count(S.home.card),
        label: '找配置指定的免费课程卡片',
        restore: () => ctx.back()
      }
    )
    await ctx.expect.path('learn/pages/detail', { label: '落地课程详情' })
    ctx.expect.equal(
      (await ctx.route()).options.courseCode,
      ctx.config.fixtures.navigationCourseCode,
      '首页点击进入配置指定的课程，避免其他测试课程改变测试数据范围'
    )

    // 章节默认全部折叠，知识点行只在展开后可见
    const expandTree = async () => {
      await ctx.expect.element(S.detail.chapterHeader, {
        timeout: ctx.config.requestTimeoutMs,
        label: '课程详情章节树'
      })
      await ctx.tap(S.detail.chapterHeader, { label: '展开第一章' })
      await sleep(800)
      await ctx.expect.element(S.detail.sectionHeader, { label: '章节下的小节' })
      await ctx.tap(S.detail.sectionHeader, { label: '展开第一个小节' })
      await sleep(800)
      await ctx.expect.element(S.detail.point, { label: '知识点行' })
      return ctx.count(S.detail.point)
    }
    const pointCount = await expandTree()
    await ctx.shot('detail-tree')

    // 章节树只展开了配置指定课程的第一个小节，缺少代表性数据时仍须告警，
    // 不变式会空转（函数自己会打 ⚠）；整章 103 个小节都展开的多档校验在 07。
    await expectTreeMasteryInvariants(ctx, { label: '首个小节' })

    // 开发环境里常有知识点还没配题（后端回 HTTP 200 + code=1 + msg「暂无题目」），逐个试到能取到题的那个；
    // 全部为空才是测试数据不足，不该算前端回归。
    // 注意 `.chapter-accordion__point` 的下标是整个已渲染章节树的下标，不只第一个小节。
    const maxTries = Math.min(pointCount, MAX_POINT_TRIES)
    for (let index = 0; index < maxTries; index += 1) {
      if (index > 0) {
        // 换下一个知识点用 reLaunch 重进详情，不用 navigateBack：从「取题为空的练习页」离开时
        // 应用会抛未捕获异常（已登记 bugfix），表现为渲染层回到了上一页、服务层页面栈却不弹，
        // 补发的 back 会一次性退好几级。这里容忍这次抛错，改用落地路由判定是否真的离开了。
        try {
          await ctx.open(
            detailUrl({ courseCode: ctx.fixtures.courseCode, title: ctx.fixtures.courseTitle })
          )
        } catch (error) {
          const [appError] = await ctx.errors()
          ctx.log(`离开空练习页时应用抛错：${appError?.message ?? error.message}`)
        }
        await ctx.expect.path('learn/pages/detail', { label: '重进课程详情换下一个知识点' })
        await expandTree()
      }
      await ctx.tap(S.detail.point, { index, label: `进入知识点学习#${index}` })
      await ctx.expect.element(S.point.masteryDot, {
        timeout: ctx.config.requestTimeoutMs,
        label: '知识点页掌握度标记'
      })
      await ctx.expect.path('learn/pages/point', { label: '落地知识点页' })

      if (index === 0) {
        // 掌握度只按修饰类断言：文案会随产品措辞调整，五档枚举才是契约
        const levels = []
        for (const name of MASTERY_LEVELS) {
          if (await ctx.has(`${S.point.masteryDot}--${name}`)) levels.push(name)
        }
        await ctx.expect.equal(
          levels.length,
          1,
          `知识点页恰好命中一档掌握度（实际 ${levels.join('、') || '无'}）`
        )
        ctx.log(`知识点掌握度档位：${levels[0]}`)
      }

      await ctx.tap(S.point.startButton, { label: '开始知识点练习' })
      await ctx.expect.path('learn/pages/exercise', { label: '落地练习页' })
      const landing = await questionLanding(ctx, {
        fetch: { method: 'GET', needle: '/knowledge_point_question/' }
      })
      if (landing === 'error') {
        throw new E2eAssertionError(
          `知识点#${index} 取题落到错误态（页面有重试入口），不是题库为空`
        )
      }
      if (landing === 'question') {
        await ctx.shot('knowledge-exercise')
        // 到此为止不作答、不交卷，避免污染掌握度与错题本数据
        return
      }
      ctx.log(`知识点#${index} 取题接口回「暂无题目」（HTTP 200 + code=1），换下一个`)
    }
    throw new E2eDataError(
      `已试 ${maxTries} 个知识点，取题接口均回「暂无题目」，该课程缺少可练的知识点题目数据`
    )
  }
}
