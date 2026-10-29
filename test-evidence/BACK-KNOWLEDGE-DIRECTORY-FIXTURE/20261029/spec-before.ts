import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, onUnmounted, ref } from 'vue';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import KnowledgeDirectory from '/@/views/course/knowledge/details/index.vue';
import CourseList from '/@/views/course/knowledge/course-list.vue';
vi.mock('/@/utils/auth', () => ({hasPermission: () => true}));
const wrappers: VueWrapper[] = [];
afterEach(() => wrappers.splice(0).forEach(wrapper => wrapper.unmount()));
function setup() {
  const unmounted: string[] = [];
  const Branch = defineComponent({
    props: { code: { type: String, required: true } },
    setup(props) {
      const value = ref('');
      onUnmounted(() => unmounted.push(props.code));
      return () => h('input', { 'data-branch': props.code, value: value.value, onInput: (event: Event) => {
 value.value = (event.target as HTMLInputElement).value;
} });
    },
  });
  const wrapper = mount(CourseList, {
    attachTo: document.body,
    props: {
      courses: [{courseCode:'A',courseName:'数学',knowledgePointCount:3},{courseCode:'B',courseName:'英语',knowledgePointCount:5}],
      activeCourseCode:'A',expandedCourseCode:'A',graph:false,courseLoading:false,coursesError:null,deleting:false,
    },
    slots: { directory: ({course}: any) => h(Branch, {code:course.courseCode}) },
    global: { directives: { auth: {}, auths: {} }, stubs: {
      ElDropdown: {template: '<div><slot/><slot name="dropdown"/></div>'},
      ElDropdownMenu: {template: '<div><slot/></div>'},
      ElDropdownItem: {template: '<button><slot/></button>'},
    } },
  });
  wrappers.push(wrapper);
  return {wrapper,unmounted};
}
describe('统一课程目录', () => {
  it('课程搜索隐藏分支时保留其输入和实例，清搜索后恢复', async () => {
    const {wrapper,unmounted} = setup();
    await wrapper.get('[data-branch="A"]').setValue('已展开章节');
    await wrapper.get('input.el-input__inner').setValue('英语');
    await flushPromises();
    expect(wrapper.get('[data-branch="A"]').isVisible()).toBe(false);
    expect(unmounted).toEqual([]);
    await wrapper.get('input.el-input__inner').setValue('');
    await flushPromises();
    expect(wrapper.get('[data-branch="A"]').isVisible()).toBe(true);
    expect((wrapper.get('[data-branch="A"]').element as HTMLInputElement).value).toBe('已展开章节');
  });
  it('切换课程仅展示当前分支，切回仍保留原分支状态', async () => {
    const {wrapper,unmounted} = setup();
    await wrapper.get('[data-branch="A"]').setValue('核心词汇');
    await wrapper.setProps({activeCourseCode:'B',expandedCourseCode:'B'});
    expect(wrapper.get('[data-branch="A"]').isVisible()).toBe(false);
    expect(wrapper.get('[data-branch="B"]').isVisible()).toBe(true);
    await wrapper.setProps({activeCourseCode:'A',expandedCourseCode:'A'});
    expect((wrapper.get('[data-branch="A"]').element as HTMLInputElement).value).toBe('核心词汇');
    expect(unmounted).toEqual([]);
    await wrapper.findAll('.course-choice')[1].trigger('click');
    expect(wrapper.emitted('choose')?.at(-1)).toEqual(['B']);
  });
  it('图谱模式保留课程切换、隐藏章节点且不销毁会话', async () => {
    const {wrapper,unmounted} = setup();
    await wrapper.setProps({graph:true});
    expect(wrapper.get('[data-branch="A"]').isVisible()).toBe(false);
    expect(wrapper.findAll('.course-choice')).toHaveLength(2);
    expect(wrapper.get('.title').text()).toContain('课程列表');
    await wrapper.setProps({graph:false});
    expect(wrapper.get('[data-branch="A"]').isVisible()).toBe(true);
    expect(unmounted).toEqual([]);
  });
});


describe('目录异步读取边界', () => {
  it('课程被移除、目录卸载后迟到的读取不继续访问组件或通知父级', async () => {
    let finish!: (ready: boolean) => void;
    const pending = new Promise<boolean>(resolve => {
 finish = resolve;
});
    const wrapper = mount(KnowledgeDirectory, {
      global: { stubs: {
        QueryTree: defineComponent({
          setup(_, {expose}) {
 expose({getTree: () => pending, getList: () => [], isReady: () => false}); return () => h('div');
},
        }),
        KnowledgeForm: true,
      } },
    });
    const operation = (wrapper.vm as any).openDialog('removed');
    await flushPromises();
    wrapper.unmount();
    finish(false);
    await expect(operation).resolves.toBeUndefined();
    expect(wrapper.emitted('tree-ready')).toBeUndefined();
  });
});
