import { describe, expect, it } from 'vitest'
import { isConfiguredCourse } from '../../../scripts/e2e/scenarios/02-course-navigation.mjs'

describe('首页课程导航的测试数据范围', () => {
  it('其他测试课程即使落在学习详情页，也不能顶替配置课程', () => {
    const path = 'subpackages/learn/pages/detail/index'
    expect(isConfiguredCourse({ path, options: { courseCode: 'e2e_stage_flow' } }, 'math')).toBe(
      false
    )
    expect(isConfiguredCourse({ path, options: { courseCode: 'math' } }, 'math')).toBe(true)
  })

  it('课程参数正确但落在课程售卖详情页仍不能通过', () => {
    expect(
      isConfiguredCourse(
        { path: 'subpackages/course/pages/detail/index', options: { courseCode: 'math' } },
        'math'
      )
    ).toBe(false)
  })
})
