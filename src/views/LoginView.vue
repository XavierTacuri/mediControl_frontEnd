<script setup>
import { reactive } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/authStore';
import BaseCard from '../components/ui/BaseCard.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseAlert from '../components/ui/BaseAlert.vue';

const router = useRouter();
const authStore = useAuthStore();

const form = reactive({ email: '', password: '' });
const errors = reactive({ email: '', password: '' });

function validate() {
  errors.email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) ? '' : 'Ingresa un correo válido.';
  errors.password = form.password.length > 0 ? '' : 'Ingresa tu contraseña.';
  return !errors.email && !errors.password;
}

async function handleSubmit() {
  if (!validate()) return;
  try {
    await authStore.login({ email: form.email, password: form.password });
    router.push('/dashboard');
  } catch {
    // El mensaje ya queda en authStore.error; esta vista solo lo muestra.
  }
}
</script>

<template>
  <main class="login-view">
    <BaseCard title="Iniciar sesión">
      <p class="login-view__subtitle">Accede a MediControl con tu correo y contraseña.</p>

      <BaseAlert v-if="authStore.error" type="error" :message="authStore.error" />

      <form novalidate @submit.prevent="handleSubmit" class="login-view__form">
        <BaseInput
          v-model="form.email"
          type="email"
          label="Correo electrónico"
          autocomplete="email"
          required
          :error="errors.email"
        />
        <BaseInput
          v-model="form.password"
          type="password"
          label="Contraseña"
          autocomplete="current-password"
          required
          :error="errors.password"
        />
        <BaseButton type="submit" :loading="authStore.status === 'loading'" class="login-view__submit">
          Iniciar sesión
        </BaseButton>
      </form>
    </BaseCard>
  </main>
</template>

<style scoped>
.login-view {
  width: 100%;
  max-width: 400px;
}

.login-view__subtitle {
  color: var(--color-text-muted);
}

.login-view__form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.login-view__submit {
  width: 100%;
}
</style>
