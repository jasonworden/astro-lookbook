<script setup lang="ts">
// A color token's computed value as hex, which contrast.ts fills in and copies on a click. Without
// JavaScript it stays hidden.
import { restartOnChange } from './page';

const props = defineProps<{ token: string }>();

restartOnChange(() => props.token);
</script>

<template>
  <button class="sg-hex" :data-hex="token" type="button" hidden></button>
</template>
