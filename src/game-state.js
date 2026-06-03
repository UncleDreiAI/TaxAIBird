(function (root, factory) {
  var api = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = api;
    return;
  }

  root.FlappyGame = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var CONFIG = Object.freeze({
    width: 400,
    height: 640,
    birdX: 110,
    birdSize: 28,
    birdStartY: 272,
    gravity: 1450,
    flapVelocity: -420,
    pipeWidth: 68,
    pipeGap: 170,
    pipeSpacing: 220,
    pipeSpeed: 175,
    pipeCount: 3,
    pipeStartOffset: 32,
    pipeMargin: 84
  });

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function createPipe(x, gapY, scored, id) {
    return {
      id: id,
      x: x,
      gapY: gapY,
      scored: Boolean(scored)
    };
  }

  function randomGapY(randomFn) {
    var min = CONFIG.pipeMargin + CONFIG.pipeGap / 2;
    var max = CONFIG.height - CONFIG.pipeMargin - CONFIG.pipeGap / 2;
    return min + (max - min) * randomFn();
  }

  function createInitialPipes(randomFn) {
    var pipes = [];
    var nextX = CONFIG.width + CONFIG.pipeStartOffset;
    var index;

    for (index = 0; index < CONFIG.pipeCount; index += 1) {
      pipes.push(createPipe(nextX, randomGapY(randomFn), false, index));
      nextX += CONFIG.pipeSpacing;
    }

    return pipes;
  }

  function createInitialState(randomFn) {
    var safeRandom = randomFn || Math.random;

    return {
      phase: "ready",
      score: 0,
      time: 0,
      nextPipeId: CONFIG.pipeCount,
      bird: {
        x: CONFIG.birdX,
        y: CONFIG.birdStartY,
        velocity: 0
      },
      pipes: createInitialPipes(safeRandom)
    };
  }

  function flap(state) {
    if (state.phase === "gameover") {
      return state;
    }

    return {
      phase: "playing",
      score: state.score,
      time: state.time,
      nextPipeId: state.nextPipeId,
      bird: {
        x: state.bird.x,
        y: state.bird.y,
        velocity: CONFIG.flapVelocity
      },
      pipes: state.pipes.map(copyPipe)
    };
  }

  function restartGame(randomFn) {
    return createInitialState(randomFn);
  }

  function copyPipe(pipe) {
    return createPipe(pipe.x, pipe.gapY, pipe.scored, pipe.id);
  }

  function getBirdBounds(bird) {
    var halfSize = CONFIG.birdSize / 2;

    return {
      left: bird.x - halfSize,
      right: bird.x + halfSize,
      top: bird.y - halfSize,
      bottom: bird.y + halfSize
    };
  }

  function collidesWithPipe(bird, pipe) {
    var birdBounds = getBirdBounds(bird);
    var gapTop = pipe.gapY - CONFIG.pipeGap / 2;
    var gapBottom = pipe.gapY + CONFIG.pipeGap / 2;
    var overlapsPipe = birdBounds.right > pipe.x && birdBounds.left < pipe.x + CONFIG.pipeWidth;

    if (!overlapsPipe) {
      return false;
    }

    return birdBounds.top < gapTop || birdBounds.bottom > gapBottom;
  }

  function collidesWithBounds(bird) {
    var bounds = getBirdBounds(bird);
    return bounds.top <= 0 || bounds.bottom >= CONFIG.height;
  }

  function replenishPipes(pipes, nextPipeId, randomFn) {
    var safeRandom = randomFn || Math.random;
    var trimmed = pipes.filter(function (pipe) {
      return pipe.x + CONFIG.pipeWidth > -40;
    });
    var workingId = nextPipeId;

    while (trimmed.length < CONFIG.pipeCount) {
      var previousPipe = trimmed[trimmed.length - 1];
      var nextX = previousPipe ? previousPipe.x + CONFIG.pipeSpacing : CONFIG.width + CONFIG.pipeStartOffset;

      trimmed.push(createPipe(nextX, randomGapY(safeRandom), false, workingId));
      workingId += 1;
    }

    return {
      pipes: trimmed,
      nextPipeId: workingId
    };
  }

  function stepGame(state, deltaSeconds, randomFn) {
    var delta = Math.max(0, deltaSeconds || 0);
    var safeRandom = randomFn || Math.random;

    if (state.phase !== "playing") {
      return state;
    }

    var nextVelocity = state.bird.velocity + CONFIG.gravity * delta;
    var nextBird = {
      x: state.bird.x,
      y: state.bird.y + nextVelocity * delta,
      velocity: nextVelocity
    };
    var nextScore = state.score;
    var movedPipes = state.pipes.map(function (pipe) {
      var movedPipe = createPipe(pipe.x - CONFIG.pipeSpeed * delta, pipe.gapY, pipe.scored, pipe.id);

      if (!movedPipe.scored && movedPipe.x + CONFIG.pipeWidth < nextBird.x) {
        movedPipe.scored = true;
        nextScore += 1;
      }

      return movedPipe;
    });
    var replenished = replenishPipes(movedPipes, state.nextPipeId, safeRandom);
    var nextState = {
      phase: "playing",
      score: nextScore,
      time: state.time + delta,
      nextPipeId: replenished.nextPipeId,
      bird: nextBird,
      pipes: replenished.pipes
    };
    var didCollide = collidesWithBounds(nextBird) || replenished.pipes.some(function (pipe) {
      return collidesWithPipe(nextBird, pipe);
    });

    if (!didCollide) {
      return nextState;
    }

    return {
      phase: "gameover",
      score: nextScore,
      time: nextState.time,
      nextPipeId: nextState.nextPipeId,
      bird: {
        x: nextBird.x,
        y: clamp(nextBird.y, CONFIG.birdSize / 2, CONFIG.height - CONFIG.birdSize / 2),
        velocity: nextBird.velocity
      },
      pipes: replenished.pipes
    };
  }

  return {
    CONFIG: CONFIG,
    createInitialState: createInitialState,
    flap: flap,
    restartGame: restartGame,
    stepGame: stepGame,
    collidesWithPipe: collidesWithPipe,
    collidesWithBounds: collidesWithBounds
  };
});
