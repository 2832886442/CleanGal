import { reactive, watch } from 'vue';

export const bridgeState = reactive({
  ratings: [],
  games: [],
});

let reactListener = null;
let vueGameListener = null;

export function onBridgeChange(fn) {
  reactListener = fn;
}

export function onGameChange(fn) {
  vueGameListener = fn;
}

watch(() => bridgeState.ratings, () => {
  if (reactListener) reactListener({ ratings: [...bridgeState.ratings] });
}, { deep: true });

watch(() => bridgeState.games, (newGames) => {
  if (vueGameListener) vueGameListener([...newGames]);
}, { deep: true });

export function syncFromReact(ratings) {
  bridgeState.ratings = ratings;
}

export function syncGamesFromReact(games) {
  bridgeState.games = games;
}
