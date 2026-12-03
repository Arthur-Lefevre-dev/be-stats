export async function* readGeoJsonFeatures(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let featuresStarted = false;
  let featuresFinished = false;
  let featureParts: string[] | undefined;
  let objectDepth = 0;
  let inString = false;
  let escaped = false;

  try {
    while (!featuresFinished) {
      const { value, done } = await reader.read();
      buffer += value
        ? decoder.decode(value, { stream: !done })
        : decoder.decode();

      if (!featuresStarted) {
        const keyIndex = buffer.indexOf('"features"');
        if (keyIndex < 0) {
          if (done) {
            throw new Error("GeoJSON response has no features array.");
          }
          buffer = buffer.slice(-32);
          continue;
        }

        const arrayIndex = buffer.indexOf("[", keyIndex);
        if (arrayIndex < 0) {
          if (done) {
            throw new Error("GeoJSON features property is not an array.");
          }
          buffer = buffer.slice(keyIndex);
          continue;
        }

        buffer = buffer.slice(arrayIndex + 1);
        featuresStarted = true;
      }

      let cursor = 0;
      while (cursor < buffer.length) {
        if (!featureParts) {
          while (
            cursor < buffer.length &&
            /[\s,]/.test(buffer[cursor] ?? "")
          ) {
            cursor += 1;
          }

          if (cursor >= buffer.length) {
            break;
          }
          if (buffer[cursor] === "]") {
            featuresFinished = true;
            cursor += 1;
            break;
          }
          if (buffer[cursor] !== "{") {
            throw new Error("GeoJSON features array contains a non-object.");
          }

          featureParts = [];
          objectDepth = 0;
          inString = false;
          escaped = false;
        }

        const segmentStart = cursor;
        let completedFeature = false;
        while (cursor < buffer.length) {
          const character = buffer[cursor];
          if (character === undefined) {
            break;
          }

          if (inString) {
            if (escaped) {
              escaped = false;
            } else if (character === "\\") {
              escaped = true;
            } else if (character === '"') {
              inString = false;
            }
          } else if (character === '"') {
            inString = true;
          } else if (character === "{") {
            objectDepth += 1;
          } else if (character === "}") {
            objectDepth -= 1;
            if (objectDepth < 0) {
              throw new Error("GeoJSON feature has unbalanced object braces.");
            }
          }

          cursor += 1;
          if (objectDepth === 0 && !inString) {
            featureParts.push(buffer.slice(segmentStart, cursor));
            const serializedFeature = featureParts.join("");
            featureParts = undefined;
            completedFeature = true;
            const parsedFeature: unknown = JSON.parse(serializedFeature);
            yield parsedFeature;
            break;
          }
        }

        if (!completedFeature && featureParts) {
          featureParts.push(buffer.slice(segmentStart));
          cursor = buffer.length;
        }
      }

      buffer = buffer.slice(cursor);
      if (done && !featuresFinished) {
        throw new Error("GeoJSON response ended before the features array.");
      }
    }

    if (featureParts) {
      throw new Error("GeoJSON response ended inside a feature.");
    }
  } finally {
    reader.releaseLock();
  }
}
