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
assert(toPublic(room()).question?.durationMs === 40000, "question lasts 40 seconds");
assert(toPublic(room()).question?.correct === undefined, "answer is hidden");
assert(!joinPlayer(code, { id: late, name: "אחר", avatarId: "star" }).ok, "late join blocked");
assert(joinPlayer(code, { id: noa, name: "מישהי", avatarId: "olive" }).ok, "rejoin allowed");
assert(toPublic(room()).players.find((player) => player.id === noa)?.name === "נועה", "name locked");

let streak = 0;
for (let index = 0; index < QUESTIONS.length; index += 1) {
  const question = QUESTIONS[index];
  if (!question) continue;
  const view = toPublic(room());
  assert(view.phase === "question", `question phase ${index}`);
  assert(view.question?.index === index, `index ${index}`);
  assert(view.question?.poll === Boolean(question.poll), `poll flag ${index}`);
  assert(view.candles === question.night, `candles ${index}`);
  const noaChoice = question.poll ? 0 : question.correct;
  assert(submitAnswer(code, noa, noaChoice), "noa answers");
  assert(submitAnswer(code, noa, 0) === false, "noa cannot change");
  const wrong = question.poll ? 1 : (question.correct + 1) % question.choices.length;
  assert(submitAnswer(code, amos, wrong), "amos answers");
  hostNext(code);
  const revealed = toPublic(room());
  assert(revealed.phase === "reveal", `reveal ${index}`);
  const winner = revealed.players.find((player) => player.id === noa);
  const loser = revealed.players.find((player) => player.id === amos);
  if (question.poll) {
    assert(revealed.question?.correct === undefined, `poll hides an answer ${index}`);
    assert(winner?.lastGain === 0 && loser?.lastGain === 0, `poll scores nothing ${index}`);
    assert(winner?.correct === null && winner.streak === streak, `poll keeps the streak ${index}`);
  } else {
    streak += 1;
    assert(revealed.question?.correct === question.correct, `correct shown ${index}`);
    const minimum = question.double ? 2900 : 1450;
    const maximum = question.double ? 3000 : 1500;
    assert((winner?.lastGain ?? 0) >= minimum && (winner?.lastGain ?? 0) <= maximum, `gain ${index}`);
    assert(loser?.lastGain === 0 && loser.streak === 0, `amos misses ${index}`);
    assert(winner?.streak === streak, `streak ${index}`);
  }
  hostNext(code);
}

assert(toPublic(room()).phase === "podium", "podium");
assert(toPublic(room()).candles === 8, "all candles");
const finalScore = toPublic(room()).players.find((player) => player.id === noa)?.score ?? 0;
assert(finalScore > 24000, `final score ${finalScore}`);

restart(code);
const again = toPublic(room());
assert(again.phase === "lobby" && again.players.every((player) => player.score === 0), "restart");

const autoCode = createRoom().code;
assert(joinPlayer(autoCode, { id: noa, name: "נועה", avatarId: "flame" }).ok, "auto noa");
assert(joinPlayer(autoCode, { id: amos, name: "עמוס", avatarId: "gelt" }).ok, "auto amos");
hostNext(autoCode);
debugExpire(autoCode);
const first = QUESTIONS[0];
const firstChoice = first?.poll ? 0 : (first?.correct ?? 0);
assert(submitAnswer(autoCode, noa, firstChoice), "auto noa answers");
const waiting = getRoom(autoCode);
assert(waiting?.phase === "question" && (waiting.endsAt ?? 0) - Date.now() > 1000, "one answer does not end the question");
assert(submitAnswer(autoCode, amos, firstChoice), "auto amos answers");
const rushing = getRoom(autoCode);
assert(rushing?.phase === "question" && (rushing.endsAt ?? 0) - Date.now() < 1000, "everyone answered ends the question");
debugExpire(autoCode);
assert(toPublic(getRoom(autoCode)!).phase === "reveal", "reveal starts on its own");
debugExpire(autoCode);
assert(toPublic(getRoom(autoCode)!).phase === "question" && toPublic(getRoom(autoCode)!).question?.index === 1, "next question starts on its own");

console.log("check ok");
