import { QUESTIONS } from "../content/questions";
import {
  createRoom,
  debugExpire,
  getRoom,
  hostNext,
  joinPlayer,
  restart,
  submitAnswer,
  toPublic,
} from "../server/engine";
import { pointsFor } from "../server/score";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(message);
    process.exit(1);
  }
}

assert(pointsFor(false, 0, 10000, false) === 0, "wrong answer scores 0");
assert(pointsFor(true, 0, 10000, false) === 1500, "instant answer is 1500");
assert(pointsFor(true, 10000, 10000, false) === 1000, "late answer keeps the base");
assert(pointsFor(true, 5000, 10000, false) === 1250, "half time is 1250");
assert(pointsFor(true, 0, 10000, true) === 3000, "double instant is 3000");

const created = createRoom();
const code = created.code;
const room = () => {
  const found = getRoom(code);
  if (!found) throw new Error("room missing");
  return found;
};

assert(!hostNext(code).ok, "empty room cannot start");
assert(!joinPlayer(code, { id: "short", name: "נועה", avatarId: "flame" }).ok, "bad id");

const noa = "11111111-1111-4111-8111-111111111111";
const amos = "22222222-2222-4222-8222-222222222222";
const late = "33333333-3333-4333-8333-333333333333";

assert(joinPlayer(code, { id: noa, name: "  נועה  ", avatarId: "flame" }).ok, "noa joins");
assert(joinPlayer(code, { id: noa, name: "נועם", avatarId: "lion" }).ok, "rename in lobby");
assert(toPublic(room()).players[0]?.name === "נועם", "lobby rename sticks");
assert(joinPlayer(code, { id: noa, name: "נועה", avatarId: "flame" }).ok, "rename back");
assert(joinPlayer(code, { id: amos, name: "עמוס", avatarId: "gelt" }).ok, "amos joins");

hostNext(code);
assert(toPublic(room()).phase === "countdown", "countdown");
debugExpire(code);
assert(toPublic(room()).phase === "question", "first question");
assert(toPublic(room()).question?.correct === undefined, "answer is hidden");
assert(!joinPlayer(code, { id: late, name: "אחר", avatarId: "star" }).ok, "late join blocked");
assert(joinPlayer(code, { id: noa, name: "מישהי", avatarId: "olive" }).ok, "rejoin allowed");
assert(toPublic(room()).players.find((player) => player.id === noa)?.name === "נועה", "name locked");

for (let index = 0; index < QUESTIONS.length; index += 1) {
  const question = QUESTIONS[index];
  const view = toPublic(room());
  assert(view.phase === "question", `question phase ${index}`);
  assert(view.question?.index === index, `index ${index}`);
  assert(view.candles === question?.night, `candles ${index}`);
  assert(submitAnswer(code, noa, question?.correct ?? 0), "noa answers");
  assert(submitAnswer(code, noa, 0) === false, "noa cannot change");
  const wrong = ((question?.correct ?? 0) + 1) % (question?.choices.length ?? 4);
  assert(submitAnswer(code, amos, wrong), "amos answers");
  hostNext(code);
  const revealed = toPublic(room());
  assert(revealed.phase === "reveal", `reveal ${index}`);
  assert(revealed.question?.correct === question?.correct, `correct shown ${index}`);
  const winner = revealed.players.find((player) => player.id === noa);
  const loser = revealed.players.find((player) => player.id === amos);
  const minimum = question?.double ? 2900 : 1450;
  const maximum = question?.double ? 3000 : 1500;
  assert((winner?.lastGain ?? 0) >= minimum && (winner?.lastGain ?? 0) <= maximum, `gain ${index}`);
  assert(loser?.lastGain === 0 && loser.streak === 0, `amos misses ${index}`);
  assert(winner?.streak === index + 1, `streak ${index}`);
  hostNext(code);
}

assert(toPublic(room()).phase === "podium", "podium");
assert(toPublic(room()).candles === 8, "all candles");
const finalScore = toPublic(room()).players.find((player) => player.id === noa)?.score ?? 0;
assert(finalScore > 35000, `final score ${finalScore}`);

restart(code);
const again = toPublic(room());
assert(again.phase === "lobby" && again.players.every((player) => player.score === 0), "restart");

console.log("check ok");
