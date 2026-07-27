<template>
  <div class="radar-chart" :style="{ width: size + 'px', height: size + 'px' }">
    <svg :width="size" :height="size" :viewBox="`0 0 ${size} ${size}`">
      <!-- 背景网格 -->
      <g :transform="`translate(${centerX}, ${centerY})`">
        <polygon
          v-for="i in 5"
          :key="'grid-' + i"
          :points="getPolygonPoints(i * 0.2)"
          fill="none"
          :stroke="gridColor"
          stroke-width="1"
          opacity="0.5"
        />
        <!-- 轴线 -->
        <line
          v-for="(dim, idx) in dimKeys"
          :key="'axis-' + idx"
          :x1="0"
          :y1="0"
          :x2="getAxisEndpoint(idx).x"
          :y2="getAxisEndpoint(idx).y"
          :stroke="gridColor"
          stroke-width="1"
          opacity="0.3"
        />
        <!-- 数据区域 -->
        <polygon
          :points="dataPoints"
          :fill="fillColor"
          fill-opacity="0.35"
          :stroke="strokeColor"
          stroke-width="2"
        />
        <!-- 数据点 -->
        <circle
          v-for="(dim, idx) in dimKeys"
          :key="'point-' + idx"
          :cx="getDataPoint(idx).x"
          :cy="getDataPoint(idx).y"
          r="3"
          :fill="strokeColor"
        />
        <!-- 标签 -->
        <text
          v-for="(dim, idx) in dimKeys"
          :key="'label-' + idx"
          :x="getLabelPosition(idx).x"
          :y="getLabelPosition(idx).y"
          text-anchor="middle"
          dominant-baseline="middle"
          :class="labelClass"
          :fill="labelColor"
          :font-size="labelFontSize"
        >
          {{ dimLabels[idx] }}
        </text>
      </g>
    </svg>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  rating: {
    type: Object,
    required: true,
  },
  size: {
    type: Number,
    default: 150,
  },
  readonly: {
    type: Boolean,
    default: true,
  },
  labelClass: {
    type: String,
    default: '',
  },
});

const dimKeys = ['art', 'story', 'music', 'character', 'route', 'system', 'voice', 'replay_value'];
const dimLabels = ['画面', '剧情', '音乐', '角色', '分支', '系统', '配音', '重玩'];

const centerX = computed(() => props.size / 2);
const centerY = computed(() => props.size / 2);
const radius = computed(() => props.size * 0.35);

const gridColor = computed(() => {
  // 使用 CSS 变量，但由于 SVG 的限制，这里用默认值
  return 'currentColor';
});

const fillColor = computed(() => {
  return '#f472b6'; // pink-400
});

const strokeColor = computed(() => {
  return '#ec4899'; // pink-500
});

const labelColor = computed(() => {
  return 'currentColor';
});

const labelFontSize = computed(() => {
  return Math.max(10, props.size * 0.08);
});

// 获取角度（从顶部开始，顺时针）
function getAngle(index) {
  return (Math.PI * 2 * index) / dimKeys.length - Math.PI / 2;
}

// 获取网格多边形顶点
function getPolygonPoints(scale) {
  const points = [];
  for (let i = 0; i < dimKeys.length; i++) {
    const angle = getAngle(i);
    const x = Math.cos(angle) * radius.value * scale;
    const y = Math.sin(angle) * radius.value * scale;
    points.push(`${x},${y}`);
  }
  return points.join(' ');
}

// 获取轴端点
function getAxisEndpoint(index) {
  const angle = getAngle(index);
  return {
    x: Math.cos(angle) * radius.value,
    y: Math.sin(angle) * radius.value,
  };
}

// 获取数据点
function getDataPoint(index) {
  const key = dimKeys[index];
  const value = (props.rating[key] || 0) / 10;
  const angle = getAngle(index);
  return {
    x: Math.cos(angle) * radius.value * value,
    y: Math.sin(angle) * radius.value * value,
  };
}

// 数据点字符串
const dataPoints = computed(() => {
  const points = [];
  for (let i = 0; i < dimKeys.length; i++) {
    const p = getDataPoint(i);
    points.push(`${p.x},${p.y}`);
  }
  return points.join(' ');
});

// 获取标签位置
function getLabelPosition(index) {
  const angle = getAngle(index);
  const labelRadius = radius.value + props.size * 0.12;
  return {
    x: Math.cos(angle) * labelRadius,
    y: Math.sin(angle) * labelRadius,
  };
}
</script>

<style scoped>
.radar-chart {
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
