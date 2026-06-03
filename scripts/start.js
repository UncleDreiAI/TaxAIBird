#!/usr/bin/env node
"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");

const ROOT_DIR = path.resolve(__dirname, "..");
const HOST = "127.0.0.1";
const OPEN_HOST = "localhost";
const START_PORT = Number(process.env.PORT) || 5173;
const MAX_PORT_ATTEMPTS = 30;
const SHOULD_OPEN_BROWSER = process.env.NO_OPEN !== "1";

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".htm": "text/html; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".zip": "application/zip"
};

function safePathFromUrl(urlPath) {
  const decoded = decodeURIComponent((urlPath || "/").split("?")[0]);
  const relativePath = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const normalizedPath = path.normalize(relativePath);
  const absolutePath = path.resolve(ROOT_DIR, normalizedPath);

  if (!absolutePath.startsWith(ROOT_DIR)) {
    return null;
  }

  return absolutePath;
}

function sendResponse(response, statusCode, contentType, body) {
  response.writeHead(statusCode, { "Content-Type": contentType });
  response.end(body);
}

function serveFile(filePath, response) {
  fs.readFile(filePath, function (error, fileBuffer) {
    if (error) {
      if (error.code === "ENOENT") {
        sendResponse(response, 404, "text/plain; charset=utf-8", "Not found");
        return;
      }

      sendResponse(response, 500, "text/plain; charset=utf-8", "Server error");
      return;
    }

    const extension = path.extname(filePath).toLowerCase();
    const mimeType = MIME_TYPES[extension] || "application/octet-stream";
    sendResponse(response, 200, mimeType, fileBuffer);
  });
}

function openBrowser(url) {
  let command = null;
  let args = [];

  if (process.platform === "win32") {
    command = "cmd";
    args = ["/c", "start", "", url];
  } else if (process.platform === "darwin") {
    command = "open";
    args = [url];
  } else {
    command = "xdg-open";
    args = [url];
  }

  try {
    const child = spawn(command, args, {
      detached: true,
      stdio: "ignore",
      windowsHide: true
    });
    child.on("error", function () {
      console.log("Opened server, but could not auto-open browser. Visit " + url);
    });
    child.unref();
  } catch (error) {
    console.log("Opened server, but could not auto-open browser. Visit " + url);
  }
}

function createServer() {
  return http.createServer(function (request, response) {
    const targetPath = safePathFromUrl(request.url);

    if (!targetPath) {
      sendResponse(response, 400, "text/plain; charset=utf-8", "Bad request");
      return;
    }

    fs.stat(targetPath, function (error, stats) {
      if (!error && stats.isDirectory()) {
        serveFile(path.join(targetPath, "index.html"), response);
        return;
      }

      serveFile(targetPath, response);
    });
  });
}

function startServer(port, attemptsLeft) {
  const server = createServer();

  server.once("error", function (error) {
    if (error && error.code === "EADDRINUSE" && attemptsLeft > 0) {
      startServer(port + 1, attemptsLeft - 1);
      return;
    }

    if (error && error.code === "EADDRINUSE") {
      console.error("Could not find an open port after " + MAX_PORT_ATTEMPTS + " attempts.");
    } else {
      console.error("Server failed to start.");
      console.error(error);
    }
    process.exit(1);
  });

  server.listen(port, HOST, function () {
    const appUrl = "http://" + OPEN_HOST + ":" + port + "/";
    console.log("");
    console.log("TaxAIBird is running.");
    console.log("Open: " + appUrl);
    console.log("Press Ctrl+C to stop.");
    console.log("");

    if (SHOULD_OPEN_BROWSER) {
      openBrowser(appUrl);
    }
  });
}

startServer(START_PORT, MAX_PORT_ATTEMPTS);
