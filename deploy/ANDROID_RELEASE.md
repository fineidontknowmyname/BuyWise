# Android APK releases on GitHub

The `Android beta release` workflow builds the existing Capacitor companion client and attaches a signed APK and SHA-256 checksum to a draft GitHub Release. It never publishes automatically. GitHub hosts the download; the app still needs the hosted website gateway, Go service and database.

The current Android interface covers overview, expense entry and optional notification capture. It is not a full copy of the redesigned website. Treat the first release as a beta until real-device checks pass.

## 1. Create your permanent signing key once

If you already have the signing key used for an installed release, reuse it. Generating another key prevents normal upgrades of that installation.

In PowerShell on your own computer, create a private signing folder outside the repository:

```powershell
$signingDirectory = Join-Path $env:USERPROFILE 'BuyWiseSigning'
New-Item -ItemType Directory -Path $signingDirectory -Force | Out-Null
& 'C:\Program Files\Java\jdk-25\bin\keytool.exe' -genkeypair `
  -keystore "$signingDirectory\buywise-release.jks" `
  -storetype JKS -alias buywise -keyalg RSA -keysize 3072 `
  -validity 10000 -dname 'CN=BuyWise'
```

Use your installed JDK's `keytool` path if it differs. Enter a strong password at the prompt, and press Enter when offered the same password for the key. Save the password in a password manager. Keep an encrypted backup of the keystore in a separate safe location. Do not overwrite it for a later release, commit it, upload it as a release asset, or paste its contents into chat.

## 2. Add GitHub signing secrets

In the BuyWise repository, open Settings > Secrets and variables > Actions > Secrets. Add these repository secrets:

| Name                      | Value                                                                          |
| ------------------------- | ------------------------------------------------------------------------------ |
| `BUYWISE_KEYSTORE_BASE64` | Base64 of the private keystore, copied using the command below                 |
| `BUYWISE_STORE_PASSWORD`  | Keystore password                                                              |
| `BUYWISE_KEY_ALIAS`       | `buywise`                                                                      |
| `BUYWISE_KEY_PASSWORD`    | Key password; the same as the store password if you accepted the default above |

Copy the keystore encoding directly to your clipboard without printing it:

```powershell
Set-Clipboard -Value ([Convert]::ToBase64String([IO.File]::ReadAllBytes("$signingDirectory\buywise-release.jks")))
```

Paste it into `BUYWISE_KEYSTORE_BASE64`, save, and clear the clipboard:

```powershell
Set-Clipboard -Value ''
```

The workflow restores the keystore temporarily on the GitHub runner and deletes that file even when the build fails. No database, SerpAPI or Groq credentials belong in Android signing secrets or the APK.

## 3. Confirm the server address

The workflow defaults to `https://buywise33.netlify.app`. It must be the website/mobile gateway origin, not the Render API address. To change it, add an Actions repository variable named `BUYWISE_SERVER_URL` with an HTTPS origin and no path or query. Changing this value affects new APKs, not previously installed ones.

Confirm that the hosted site and `/api/mobile` gateway work before building. The native client's timeouts may be shorter than a sleeping free backend's cold start; wake the backend before device testing and record this limitation.

## 4. Make the workflow available

Commit and push the reviewed workflow and application changes yourself. GitHub must have `.github/workflows/android-release.yml` on the repository's default branch before the manual Run workflow button is available. Do not merge an outdated application branch just to expose the workflow.

## 5. Build a draft

Open Actions > Android beta release > Run workflow. Select the branch containing the intended application source and enter:

| Field        | First beta example |
| ------------ | ------------------ |
| Version      | `0.1.0-beta.1`     |
| Version code | `1`                |
| Prerelease   | Enabled            |

Increase the version code for every published Android build, regardless of its version name. Keep using the same signing key. Existing releases and tags are not overwritten. Use a new version when an earlier draft already exists.

The workflow installs Node 22, Java 21 and Android SDK 36; builds the mobile assets; syncs Capacitor; builds a signed release APK; verifies its signature; and creates a draft release tagged at the exact selected commit. Signature verification establishes signing integrity, not usability or financial correctness.

The Android project uses Android Gradle Plugin 8.13.0 with the Gradle 8.13 wrapper. Keep this pair compatible when updating build tools: AGP 8.x cannot run on Gradle 9.6 or newer because those versions remove an internal API it uses.

The mobile lockfile updates `cross-spawn` within its existing range, and overrides the CLI's vulnerable `tar` dependency with version 8.1.0. Keep the mobile dependency audit passing when updating Capacitor. The workflow stops on high or critical mobile-toolchain advisories.

## 6. Test and publish

Open the draft under Releases and download the APK as the repository owner or a maintainer with access. Source ZIP/TAR downloads are not installers. Install on a physical phone. If an existing debug build uses a different key, Android will reject an in-place update; uninstall that debug build first, which clears its device-local state.

Check sign-in, restart/session persistence, sign-out, overview amounts, manual expense entry, duplicate retry behaviour and unavailable-network messages. Verify optional notification capture only with explicit device permission. Before the next release, verify installing a higher-version APK signed with the same key preserves the expected local state and account access.

Require the existing Release gates workflow to pass for the selected commit. After device testing, publish the draft as a prerelease for pilot users. They download the APK and allow installation from their chosen browser when Android requests it. GitHub Releases does not automatically install updates. The repository owner must publish later APKs, and users install them manually.

Private repository releases remain private. A public download link requires a public repository or a separate public distribution repository; this workflow does not change repository visibility or send private source to another repository. Broader Android distribution can also be subject to developer verification requirements; confirm current requirements before expanding beyond the pilot.

An Android SDK build on GitHub and real-device checks must succeed before calling the release ready. A mobile web build alone is insufficient.
