declare module '*.css' {
  const content: string;
  export default content;
}

declare module '@/ranking-vue/RankingApp.vue' {
  const RankingApp: any;
  export default RankingApp;
}

declare module '@/ranking-vue/bridge' {
  export function onBridgeChange(callback: () => void): () => void;
}

declare module '@/rating-vue/RatingApp.vue' {
  const RatingApp: any;
  export default RatingApp;
}

declare module '@/rating-vue/bridge' {
  export function onBridgeChange(callback: () => void): () => void;
  export function onGameChange(callback: (games: any[]) => void): () => void;
  export function syncGamesFromReact(games: any[]): void;
}
