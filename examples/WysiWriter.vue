<!-- Vue 3.4 or later. Use it the way you use a textarea: <WysiWriter v-model="text" /> -->
<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { replace } from 'wysiwriter';

const text = defineModel({ default: '' });
const textarea = ref(null);
let writer;

onMounted(() => {
  writer = replace(textarea.value, { format: 'markdown' });
});
onBeforeUnmount(() => writer?.destroy());
</script>

<template>
  <textarea ref="textarea" v-model="text"></textarea>
</template>
