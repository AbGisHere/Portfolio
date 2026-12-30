/**
 * (0.6.81) A UTF-8 TextDecoder for Safari before 14.1 (instrumentation-client.js).
 * Asked with `ignoreBOM`, its own puts a byte-order mark in the text that isn't
 * in the bytes, and React reads a page's data that way (since Next 16.5's):
 * every page of the site was "Lost the trail" on iOS 14.0. Same results as the
 * standard's: a mark at the very start is dropped unless asked to be kept, a
 * broken sequence is U+FFFD.
 */
export class Utf8Decoder {
  constructor(ignoreBOM = false) {
    this.encoding = 'utf-8';
    this.fatal = false;
    this.ignoreBOM = ignoreBOM;
    this.reset();
  }
  reset() {
    this.need = 0; // bytes still to come for this character
    this.code = 0;
    this.low = 0x80; // what the next byte may be
    this.high = 0xbf;
    this.started = false;
  }
  decode(input, options) {
    const bytes = !input ? [] : ArrayBuffer.isView(input) ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength) : new Uint8Array(input);
    let text = '';
    let units = [];
    const put = c => {
      if (!this.started) {
        this.started = true;
        if (c === 0xfeff && !this.ignoreBOM) return;
      }
      if (c > 0xffff) units.push(0xd800 + ((c - 0x10000) >> 10), 0xdc00 + ((c - 0x10000) & 0x3ff));
      else units.push(c);
      if (units.length > 4096) {
        text += String.fromCharCode.apply(null, units);
        units = [];
      }
    };
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      if (this.need) {
        if (b < this.low || b > this.high) {
          this.need = 0;
          this.low = 0x80;
          this.high = 0xbf;
          put(0xfffd);
          i--; // read again, as the start of a character
          continue;
        }
        this.low = 0x80;
        this.high = 0xbf;
        this.code = (this.code << 6) | (b & 0x3f);
        if (--this.need === 0) put(this.code);
      } else if (b < 0x80) put(b);
      else if (b >= 0xc2 && b <= 0xdf) {
        this.need = 1;
        this.code = b & 0x1f;
      } else if (b >= 0xe0 && b <= 0xef) {
        this.need = 2;
        this.code = b & 0xf;
        if (b === 0xe0) this.low = 0xa0;
        if (b === 0xed) this.high = 0x9f;
      } else if (b >= 0xf0 && b <= 0xf4) {
        this.need = 3;
        this.code = b & 0x7;
        if (b === 0xf0) this.low = 0x90;
        if (b === 0xf4) this.high = 0x8f;
      } else put(0xfffd);
    }
    if (!(options && options.stream)) {
      if (this.need) put(0xfffd);
      this.reset();
    }
    return text + String.fromCharCode.apply(null, units);
  }
}
