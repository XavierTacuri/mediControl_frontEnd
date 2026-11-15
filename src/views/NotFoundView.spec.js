import { describe, expect, it } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import NotFoundView from './NotFoundView.vue';

describe('NotFoundView', () => {
  it('shows a friendly message and a link back to the dashboard', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' } },
        { path: '/dashboard', name: 'dashboard', component: { template: '<div>dashboard</div>' } },
      ],
    });
    router.push('/');
    await router.isReady();

    const wrapper = mount(NotFoundView, { global: { plugins: [router] } });
    expect(wrapper.text()).toContain('Página no encontrada');

    await wrapper.get('button').trigger('click');
    await flushPromises();
    expect(router.currentRoute.value.name).toBe('dashboard');
  });
});
