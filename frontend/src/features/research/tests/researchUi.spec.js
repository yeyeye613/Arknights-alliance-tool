import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import ResearchPanel from '../components/ResearchPanel.vue';

const operators = { A: { tier: 'Ⅰ' } };

afterEach(() => vi.restoreAllMocks());

describe('规程对局操作', () => {
  it('第 2 回合升至 2 级花费 4 资金', async () => {
    const wrapper = mount(ResearchPanel, { props: { operators } });
    await wrapper.findAll('.shop-cards button')[0].trigger('click');
    await wrapper.findAll('.summary button')[1].trigger('click');
    expect(wrapper.find('.summary').text()).toContain('资金 5');
    expect(wrapper.findAll('.summary button')[0].text()).toContain('升级 · 4');
    await wrapper.findAll('.summary button')[0].trigger('click');
    expect(wrapper.find('.summary').text()).toContain('资金 1');
    expect(wrapper.find('.summary').text()).toContain('调度中心 2 级');
    wrapper.unmount();
  });

  it('从干员列表拖入地图后滑动确定朝向', async () => {
    const wrapper = mount(ResearchPanel, { props: { operators } });
    await wrapper.findAll('.shop-cards button')[0].trigger('click');
    const map = wrapper.find('.map').element;
    vi.spyOn(map, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 100, height: 100 });
    document.elementFromPoint = () => map;
    wrapper.find('.unit').element.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }));
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 30, clientY: 40 }));
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 60, clientY: 40 }));
    window.dispatchEvent(new MouseEvent('pointerup', { clientX: 60, clientY: 40 }));
    await nextTick();
    expect(wrapper.find('.map .marker').attributes('style')).toContain('left: 30%');
    expect(wrapper.find('.map .marker').text()).toBe('→');
    wrapper.unmount();
  });
});
