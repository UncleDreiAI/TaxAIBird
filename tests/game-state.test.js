const test = require("node:test");
const assert = require("node:assert/strict");
const {
  CONFIG,
  createInitialState,
  flap,
  restartGame,
  stepGame
} = require("../src/game-state.js");

test("flap starts the game and applies upward velocity", function () {
  const initialState = createInitialState(function () {
    return 0.5;
  });
  const nextState = flap(initialState);

  assert.equal(initialState.phase, "ready");
  assert.equal(nextState.phase, "playing");
  assert.equal(nextState.bird.velocity, CONFIG.flapVelocity);
  assert.equal(nextState.bird.y, initialState.bird.y);
});

test("passing a pipe increments the score only once", function () {
  const initialState = createInitialState(function () {
    return 0.5;
  });
  const state = {
    phase: "playing",
    score: 0,
    time: initialState.time,
    nextPipeId: initialState.nextPipeId,
    bird: {
      x: initialState.bird.x,
      y: initialState.pipes[0].gapY,
      velocity: 0
    },
    pipes: [
      {
        id: initialState.pipes[0].id,
        x: CONFIG.birdX - CONFIG.pipeWidth + 4,
        gapY: initialState.pipes[0].gapY,
        scored: false
      },
      initialState.pipes[1],
      initialState.pipes[2]
    ]
  };
  const afterPass = stepGame(state, 0.05, function () {
    return 0.5;
  });
  const afterSecondStep = stepGame(afterPass, 0.05, function () {
    return 0.5;
  });

  assert.equal(afterPass.score, 1);
  assert.equal(afterSecondStep.score, 1);
});

test("leaving the play bounds ends the run", function () {
  const initialState = createInitialState(function () {
    return 0.5;
  });
  const state = {
    phase: "playing",
    score: 0,
    time: initialState.time,
    nextPipeId: initialState.nextPipeId,
    bird: {
      x: initialState.bird.x,
      y: CONFIG.height - CONFIG.birdSize / 2 - 2,
      velocity: 180
    },
    pipes: initialState.pipes
  };
  const nextState = stepGame(state, 0.05, function () {
    return 0.5;
  });

  assert.equal(nextState.phase, "gameover");
});

test("restart creates a fresh ready state", function () {
  const restarted = restartGame(function () {
    return 0.25;
  });

  assert.equal(restarted.phase, "ready");
  assert.equal(restarted.score, 0);
  assert.equal(restarted.bird.velocity, 0);
  assert.equal(restarted.pipes.length, CONFIG.pipeCount);
});
