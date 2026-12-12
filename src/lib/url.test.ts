import { findVideoUrl, parseVideoUrl } from './url';

const ID = 'dQw4w9WgXcQ';
const YT = `https://www.youtube.com/watch?v=${ID}`;

describe('parseVideoUrl — YouTube', () => {
  it.each([
    [`https://www.youtube.com/watch?v=${ID}`],
    [`https://youtube.com/watch?v=${ID}&t=42s`],
    [`https://m.youtube.com/watch?v=${ID}&list=PL123&index=2`],
    [`https://music.youtube.com/watch?v=${ID}`],
    [`https://youtu.be/${ID}`],
    [`https://youtu.be/${ID}?si=abcdef`],
    [`https://www.youtube.com/shorts/${ID}`],
    [`https://www.youtube.com/live/${ID}?feature=share`],
    [`https://www.youtube.com/embed/${ID}`],
    [`youtube.com/watch?v=${ID}`],
    [`  ${YT}  `],
  ])('accepts %s', (input) => {
    expect(parseVideoUrl(input)).toEqual({ platform: 'youtube', id: ID, url: YT });
  });

  it.each([
    ['https://www.youtube.com/'],
    ['https://www.youtube.com/watch'],
    ['https://www.youtube.com/watch?v=short'],
    ['https://www.youtube.com/@somechannel'],
    ['https://www.youtube.com/playlist?list=PL123'],
    [`https://notyoutube.com/watch?v=${ID}`],
  ])('rejects %s', (input) => {
    expect(parseVideoUrl(input)).toBeNull();
  });
});

describe('parseVideoUrl — X/Twitter', () => {
  const TID = '1880000000000000001';
  const X = `https://x.com/i/status/${TID}`;

  it.each([
    [`https://x.com/someone/status/${TID}`],
    [`https://twitter.com/someone/status/${TID}?s=20`],
    [`https://mobile.twitter.com/someone/status/${TID}`],
    [`https://x.com/someone/status/${TID}/video/1`],
    [`https://x.com/i/web/status/${TID}`],
    [`x.com/someone/status/${TID}`],
  ])('accepts %s', (input) => {
    expect(parseVideoUrl(input)).toEqual({ platform: 'x', id: TID, url: X });
  });

  it.each([
    ['https://x.com/someone'],
    ['https://x.com/someone/status/'],
    ['https://x.com/someone/status/abc'],
    [`https://notx.com/someone/status/${TID}`],
  ])('rejects %s', (input) => {
    expect(parseVideoUrl(input)).toBeNull();
  });
});

describe('parseVideoUrl — garbage', () => {
  it.each([[''], ['   '], ['hello world'], ['https://example.com/video.mp4'], ['ftp://youtu.be/x']])(
    'rejects %p',
    (input) => {
      expect(parseVideoUrl(input)).toBeNull();
    }
  );
});

describe('findVideoUrl', () => {
  it('finds a link inside shared text', () => {
    expect(findVideoUrl(`Olha isso: https://youtu.be/${ID} kkk`)?.id).toBe(ID);
  });

  it('returns null when no link is present', () => {
    expect(findVideoUrl('nada aqui')).toBeNull();
  });
});
