declare module '../ranking-vue/RankingApp.vue' {
  const RankingApp: any;
  export default RankingApp;
}

declare module '../ranking-vue/bridge' {
  export function onBridgeChange(callback: () => void): () => void;
}
