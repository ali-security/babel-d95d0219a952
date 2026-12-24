"use strict";

// Prints every skipped Jest test with the upstream reason it is skipped, after
// the default summary, so the CI log ends with a complete skip report.
// Kept ES2015-only: the Node 6 leg loads it untranspiled.

const path = require("path");

function reasonFor(relFile, testCase) {
  if (relFile === "packages/babel-plugin-syntax-decorators/test/index.js") {
    return "upstream test.skip: 'decoratorsBeforeExport' is not yet a required option";
  }
  if (
    process.env.TEST_TYPE === "cov" &&
    relFile.indexOf("packages/babel-preset-env-standalone/") === 0
  ) {
    return "upstream describe.skip under TEST_TYPE=cov";
  }
  const lastSegment = String(testCase.title || "")
    .split("/")
    .pop();
  if (
    lastSegment.charAt(0) === "." ||
    /test\/(index|.*fixtures.*)\.js$/.test(relFile)
  ) {
    return "disabled fixture: task directory name starts with '.' (babel-helper-fixtures sets disabled, runner uses it.skip)";
  }
  return "skipped by upstream test code";
}

class JestSkippedReporter {
  constructor(globalConfig) {
    this._rootDir = globalConfig.rootDir;
  }

  onRunComplete(contexts, results) {
    const byReason = {};
    let skipped = 0;
    results.testResults.forEach(fileResult => {
      const relFile = path
        .relative(this._rootDir, fileResult.testFilePath)
        .split(path.sep)
        .join("/")
        .replace(/^packages\//, "");
      (fileResult.testResults || []).forEach(testCase => {
        if (testCase.status !== "pending" && testCase.status !== "todo") {
          return;
        }
        const reason = reasonFor("packages/" + relFile, testCase);
        (byReason[reason] = byReason[reason] || []).push(
          relFile + " > " + testCase.fullName
        );
        skipped++;
      });
    });

    process.stdout.write("\n=== Skipped tests (" + skipped + "), grouped by reason ===\n");
    Object.keys(byReason).forEach(reason => {
      process.stdout.write("REASON (" + byReason[reason].length + " tests): " + reason + "\n");
      byReason[reason].forEach(name => process.stdout.write("  SKIPPED " + name + "\n"));
    });
    process.stdout.write("=== Skipped tests by reason ===\n");
    Object.keys(byReason).forEach(reason => {
      process.stdout.write(byReason[reason].length + " x " + reason + "\n");
    });
    process.stdout.write(
      "=== Jest totals: " +
        results.numPassedTests +
        " passed, " +
        results.numFailedTests +
        " failed, " +
        results.numPendingTests +
        " skipped, " +
        results.numTotalTests +
        " total (" +
        results.numPassedTestSuites +
        " of " +
        results.numTotalTestSuites +
        " suites passed) on Node " +
        process.version +
        " ===\n"
    );
  }
}

module.exports = JestSkippedReporter;
