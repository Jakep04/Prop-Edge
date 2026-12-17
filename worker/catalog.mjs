export const sports = { NFL: "football_nfl", NBA: "basketball_nba" };
// Only documented full-game numeric Over/Under markets. Keys match existing logs where available.
export const markets = {
  NBA: {
    points:"points", rebounds:"rebounds", assists:"assists", threes:"threes",
    steals:"steals", blocks:"blocks", blocks_steals:"steals_blocks", turnovers:"turnovers",
    field_goals_made:"field_goals", field_goals_attempted:"field_goal_attempts",
    threes_attempted:"three_attempts", twos_made:"twos_made", twos_attempted:"twos_attempted",
    free_throws_made:"free_throws", free_throws_attempted:"free_throw_attempts",
    offensive_rebounds:"offensive_rebounds", defensive_rebounds:"defensive_rebounds",
    points_rebounds_assists:"points_rebounds_assists"
  },
  NFL: {
    pass_yds:"passing_yards", pass_tds:"passing_tds", pass_interceptions:"passing_interceptions",
    pass_completions:"completions", pass_attempts:"attempts", longest_completion:"longest_completion",
    rush_yds:"rushing_yards", rush_attempts:"carries", rush_tds:"rushing_tds",
    rush_longest:"longest_rush", reception_yds:"receiving_yards", receptions:"receptions",
    reception_tds:"receiving_tds", reception_longest:"longest_reception",
    pass_rush_yds:"passing_rushing_yards", rush_reception_yds:"rushing_receiving_yards",
    sacks:"def_sacks", field_goals_made:"field_goals_made", extra_points_made:"extra_points_made",
    kicking_points:"kicking_points", fumbles_lost:"fumbles_lost", solo_tackles:"def_tackles_solo",
    tackles_assists:"tackles_assists", assists:"def_assists", defensive_interceptions:"def_interceptions"
  },
};
export function oddsURL(league) {
  if (!Object.hasOwn(sports, league)) throw Error("league");
  const url = new URL("https://api.prop-line.com/v1/sports/"+sports[league]+"/odds");
  url.searchParams.set("markets",Object.keys(markets[league]).map(k=>"player_"+k).join(","));
  url.searchParams.set("max_age","600");
  return url;
}
