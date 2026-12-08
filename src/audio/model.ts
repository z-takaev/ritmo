export const completionSounds = [
  { id: "classic", label: "Классический", description: "Текущий звук Ritmo" },
  { id: "drop", label: "Мягкий", description: "Короткий спокойный отклик" },
  { id: "wood", label: "Щелчок", description: "Лёгкое точное касание" },
  { id: "spark", label: "Колокольчик", description: "Чистый затухающий звон" },
  {
    id: "chord",
    label: "Двойной",
    description: "Два коротких сигнала готовности",
  },
] as const;
export type CompletionSoundId = (typeof completionSounds)[number]["id"];
export type FeedbackSoundId = CompletionSoundId | RewardSoundId;
export const completionSoundMetadataKey = "completion_sound";
export function validateCompletionSound(
  value: unknown,
): asserts value is CompletionSoundId {
  if (!completionSounds.some((sound) => sound.id === value))
    throw new Error("Неизвестный звук выполнения.");
}

export const rewardSounds = [
  {
    id: "purchase",
    label: "Монета",
    description: "Текущий звон настоящей монеты",
  },
  {
    id: "register",
    label: "Касса",
    description: "Щелчок и короткий звон кассы",
  },
  {
    id: "wallet",
    label: "Кошелёк",
    description: "Лёгкий перезвон нескольких монет",
  },
  {
    id: "payment",
    label: "Терминал",
    description: "Мягкий сигнал успешной оплаты",
  },
  { id: "reward", label: "Награда", description: "Короткий восходящий звон" },
] as const;
export type RewardSoundId = (typeof rewardSounds)[number]["id"];
export const rewardSoundMetadataKey = "reward_sound";
export function validateRewardSound(
  value: unknown,
): asserts value is RewardSoundId {
  if (!rewardSounds.some((sound) => sound.id === value))
    throw new Error("Неизвестный звук награды.");
}
