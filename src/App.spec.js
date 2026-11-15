import { describe, expect, it } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import App from './App.vue';
import PublicLayout from './components/layout/PublicLayout.vue';

describe('App', () => {
  it('renders the view matched by the current route', async () => {
    setActivePinia(createPinia());
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/',
          component: PublicLayout,
          children: [{ path: 'login', name: 'login', component: { template: '<h1>Iniciar sesión</h1>' } }],
        },
      ],
    });
    router.push('/login');
    await router.isReady();

    const wrapper = mount(App, { global: { plugins: [router] } });
    await flushPromises();

    expect(wrapper.text()).toContain('Iniciar sesión');
  });
});
