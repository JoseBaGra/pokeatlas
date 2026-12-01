import { readFile, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const rootDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const versionFiles = {
  packageJson: path.join(rootDirectory, 'package.json'),
  tauriConfig: path.join(rootDirectory, 'src-tauri/tauri.conf.json'),
  cargoToml: path.join(rootDirectory, 'src-tauri/Cargo.toml'),
};

const contents = Object.fromEntries(
  await Promise.all(
    Object.entries(versionFiles).map(async ([name, filePath]) => [
      name,
      await readFile(filePath, 'utf8'),
    ]),
  ),
);

const packageVersion = JSON.parse(contents.packageJson).version;
const tauriVersion = JSON.parse(contents.tauriConfig).version;
const cargoVersion = contents.cargoToml
  .split(/^\[/m)
  .find((section) => section.startsWith('package]'))
  ?.match(/^version\s*=\s*"([^"]+)"/m)?.[1];
const currentVersions = [packageVersion, tauriVersion, cargoVersion];

if (currentVersions.some((version) => !version) || new Set(currentVersions).size !== 1) {
  throw new Error('App versions are missing or inconsistent across version files.');
}

const currentVersion = packageVersion;
console.log(`Current app version: ${currentVersion}`);

let newVersion = process.argv[2];
if (!newVersion) {
  const prompt = createInterface({ input: stdin, output: stdout });
  newVersion = (await prompt.question('New version: ')).trim();
  prompt.close();
}

const isSemverIdentifier = (identifier) => /^[0-9A-Za-z-]+$/.test(identifier);
const isNumericIdentifier = (identifier) => /^(0|[1-9]\d*)$/.test(identifier);
const isValidSemver = (version) => {
  const [release, buildMetadata, ...extraBuildMetadata] = version.split('+');
  if (!release || extraBuildMetadata.length > 0) {
    return false;
  }

  const prereleaseSeparator = release.indexOf('-');
  const coreVersion = prereleaseSeparator === -1 ? release : release.slice(0, prereleaseSeparator);
  const prerelease =
    prereleaseSeparator === -1 ? [] : release.slice(prereleaseSeparator + 1).split('.');
  const build = buildMetadata === undefined ? [] : buildMetadata.split('.');
  const core = coreVersion.split('.');

  return (
    core.length === 3 &&
    core.every(isNumericIdentifier) &&
    prerelease.every(
      (identifier) =>
        isSemverIdentifier(identifier) &&
        (!/^\d+$/.test(identifier) || isNumericIdentifier(identifier)),
    ) &&
    build.every(isSemverIdentifier)
  );
};

if (!isValidSemver(newVersion)) {
  throw new Error(`Invalid version "${newVersion}". Use semantic versioning (for example 1.0.0).`);
}

if (newVersion === currentVersion) {
  console.log('The app is already at that version.');
  process.exit(0);
}

const replaceJsonVersion = (source) =>
  source.replace(/("version"\s*:\s*")[^"]+(")/, `$1${newVersion}$2`);
const packageJson = replaceJsonVersion(contents.packageJson);
const tauriConfig = replaceJsonVersion(contents.tauriConfig);
if (packageJson === contents.packageJson || tauriConfig === contents.tauriConfig) {
  throw new Error('Could not locate the app version in package.json or tauri.conf.json.');
}

const cargoTomlLines = contents.cargoToml.split(/\r?\n/);
const cargoTomlLineEnding = contents.cargoToml.includes('\r\n') ? '\r\n' : '\n';
let inPackageSection = false;
let cargoVersionUpdated = false;
for (let index = 0; index < cargoTomlLines.length; index += 1) {
  if (/^\[.+\]$/.test(cargoTomlLines[index])) {
    inPackageSection = cargoTomlLines[index] === '[package]';
  } else if (inPackageSection && /^version\s*=/.test(cargoTomlLines[index])) {
    cargoTomlLines[index] = cargoTomlLines[index].replace(/"[^"]+"/, `"${newVersion}"`);
    cargoVersionUpdated = true;
    break;
  }
}

if (!cargoVersionUpdated) {
  throw new Error('Could not locate the app version in Cargo.toml.');
}

await Promise.all([
  writeFile(versionFiles.packageJson, packageJson),
  writeFile(versionFiles.tauriConfig, tauriConfig),
  writeFile(versionFiles.cargoToml, cargoTomlLines.join(cargoTomlLineEnding)),
]);

console.log(`Updated app version: ${currentVersion} -> ${newVersion}`);
