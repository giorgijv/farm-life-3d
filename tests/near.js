/* Says which tests came near the end of their time, before one of them is over
   it. A slow machine is no fault of the farm's, and for a while it was GitHub's
   slowest that found out which limits were too near, by going red. */
const NEAR = 0.6;

class Near {
  near = [];

  onTestEnd(test, result) {
    const of = test.timeout ? result.duration / test.timeout : 0;
    if (of > NEAR) this.near.push({ test, line: `${Math.round(result.duration / 1000)} of its ${Math.round(test.timeout / 1000)} seconds: ${test.title}` });
  }

  onEnd() {
    const { relative } = require('path');
    for (const { test, line } of this.near) {
      const { file, line: at } = test.location;
      // For GitHub to put beside the line it is about: one line, and none of its own marks in it.
      console.log(process.env.GITHUB_ACTIONS
        ? `::warning file=${relative(process.cwd(), file)},line=${at},title=Near the end of its time::${line.replace(/%/g, '%25')}`
        : `  near the end of its time, ${relative(process.cwd(), file)}:${at}, ${line}`);
    }
  }

  printsToStdio() { return false; }
}

module.exports = Near;
