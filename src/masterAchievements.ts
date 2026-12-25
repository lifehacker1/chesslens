// Historical achievements are editorial facts, separate from collected-game
// statistics and anything inferred about a player's chess strength.
import source from "../data/master-curation/profile-achievements-v1/achievements.json";

export const masterAchievementSource = source;
export const masterAchievements = new Map(
  source.profiles.map((profile) => [
    profile.playerId,
    {
      ...profile,
      achievements: [...profile.achievements].sort((a, b) => b.year - a.year),
    },
  ]),
);

export function getMasterAchievements(playerId: string) {
  return masterAchievements.get(playerId);
}
