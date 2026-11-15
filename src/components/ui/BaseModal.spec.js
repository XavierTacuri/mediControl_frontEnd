import { afterEach, describe, expect, it } from 'vitest';
import { mount, DOMWrapper } from '@vue/test-utils';
import { defineComponent, ref } from 'vue';
import BaseModal from './BaseModal.vue';

// BaseModal usa <Teleport to="body">: su contenido vive fuera del árbol
// del wrapper montado, directamente en document.body — hay que buscarlo
// con un DOMWrapper sobre document.body (igual que en los specs de
// PatientsView/AppointmentsView).
function body() {
  return new DOMWrapper(document.body);
}

// Monta un botón real que abre el modal, para poder probar "el foco
// vuelve al elemento que lo abrió" de forma realista (sección 13).
function mountWithTrigger(slotContent = '<button>Primero</button><button>Segundo</button>') {
  const Host = defineComponent({
    components: { BaseModal },
    setup() {
      const open = ref(false);
      return { open };
    },
    template: `
      <button id="opener">Abrir</button>
      <BaseModal v-model="open" title="Título de prueba">
        ${slotContent}
      </BaseModal>
    `,
  });
  return mount(Host, { attachTo: document.body });
}

describe('BaseModal (diálogo accesible, sección 13)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('renders nothing when closed', () => {
    mountWithTrigger();
    expect(body().find('[role="dialog"]').exists()).toBe(false);
  });

  it('moves focus into the dialog when it opens', async () => {
    const wrapper = mountWithTrigger();
    wrapper.vm.open = true;
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    expect(document.activeElement.getAttribute('role')).toBe('dialog');
  });

  it('returns focus to the element that opened it once closed', async () => {
    const wrapper = mountWithTrigger();
    const opener = wrapper.get('#opener').element;
    opener.focus();
    expect(document.activeElement).toBe(opener);

    wrapper.vm.open = true;
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();
    expect(document.activeElement).not.toBe(opener);

    wrapper.vm.open = false;
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    expect(document.activeElement).toBe(opener);
  });

  it('closes on Escape', async () => {
    const wrapper = mountWithTrigger();
    wrapper.vm.open = true;
    await wrapper.vm.$nextTick();

    await body().find('[role="dialog"]').trigger('keydown', { key: 'Escape' });
    await wrapper.vm.$nextTick();

    expect(body().find('[role="dialog"]').exists()).toBe(false);
  });

  it('closes on clicking the overlay (outside the dialog)', async () => {
    const wrapper = mountWithTrigger();
    wrapper.vm.open = true;
    await wrapper.vm.$nextTick();

    await body().find('.base-modal__overlay').trigger('mousedown');
    await wrapper.vm.$nextTick();

    expect(body().find('[role="dialog"]').exists()).toBe(false);
  });

  it('traps Tab inside the dialog: Tab on the last element cycles to the first', async () => {
    const wrapper = mountWithTrigger();
    wrapper.vm.open = true;
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    const dialog = body().get('[role="dialog"]').element;
    const focusable = dialog.querySelectorAll('button');
    const last = focusable[focusable.length - 1];
    last.focus();
    expect(document.activeElement).toBe(last);

    await body().get('[role="dialog"]').trigger('keydown', { key: 'Tab' });

    expect(document.activeElement).toBe(focusable[0]);
  });

  it('traps Shift+Tab inside the dialog: Shift+Tab on the first element cycles to the last', async () => {
    const wrapper = mountWithTrigger();
    wrapper.vm.open = true;
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();

    const dialog = body().get('[role="dialog"]').element;
    const focusable = dialog.querySelectorAll('button');
    focusable[0].focus();

    await body().get('[role="dialog"]').trigger('keydown', { key: 'Tab', shiftKey: true });

    expect(document.activeElement).toBe(focusable[focusable.length - 1]);
  });

  it('has an accessible name via aria-labelledby pointing at the visible title', async () => {
    const wrapper = mountWithTrigger();
    wrapper.vm.open = true;
    await wrapper.vm.$nextTick();

    const dialog = body().get('[role="dialog"]');
    const labelId = dialog.attributes('aria-labelledby');
    expect(body().find(`#${labelId}`).text()).toBe('Título de prueba');
  });
});
