const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '..');
const backendRoot = path.resolve(workspaceRoot, 'backend');

const config = getDefaultConfig(projectRoot);

// Loại trừ backend/ khỏi watchFolders để Metro trên Windows không mở quá giới hạn file (EMFILE).
config.watchFolders = (config.watchFolders ?? []).filter(
  (folder) => path.resolve(folder) !== backendRoot,
);

const extraBlocked = [
  /[\\/]backend[\\/]/,
  /[\\/]anh-bao-cao[\\/]/,
  /[\\/]docs[\\/]/,
  /[\\/]scripts[\\/]/,
  /[\\/]\.codegraph[\\/]/,
];

const existingBlockList = config.resolver.blockList;
config.resolver.blockList = Array.isArray(existingBlockList)
  ? [...existingBlockList, ...extraBlocked]
  : existingBlockList
    ? [existingBlockList, ...extraBlocked]
    : extraBlocked;

module.exports = config;
