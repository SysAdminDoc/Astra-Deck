'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const InnertubeSession = require('../extension/core/innertube-session.js');

const signedIn = {
    cookie: 'PREF=x; SAPISID=abc/def',
    querySelectorAll: () => [{ textContent: 'ytcfg.set({"DATASYNC_ID":"12345||"});' }]
};

test('the signed-in check reads only non-empty SAPISID cookies', () => {
    assert.equal(InnertubeSession.hasSignedInCookies(signedIn), true);
    assert.equal(InnertubeSession.hasSignedInCookies({ cookie: 'OTHER_SAPISID=x; SAPISID=' }), false);
    assert.equal(InnertubeSession.hasSignedInCookies({ cookie: '__Secure-3PAPISID=third' }), true);
    assert.equal(InnertubeSession.hasSignedInCookies(null), false);
});

test('the playlist picker reads YouTube\'s add-to-playlist options', () => {
    // playlist/get_add_to_playlist, as YouTube.js parses it
    // (AddToPlaylist.playlists[].PlaylistAddToOption).
    const response = {
        contents: [{
            addToPlaylistRenderer: {
                playlists: [
                    { playlistAddToOptionRenderer: { playlistId: 'WL', title: { simpleText: 'Watch later' }, containsSelectedVideos: 'NONE' } },
                    { playlistAddToOptionRenderer: { playlistId: 'PLabc123', title: { runs: [{ text: 'Road ' }, { text: 'trip' }] }, containsSelectedVideos: 'ALL' } },
                    { playlistAddToOptionRenderer: { playlistId: 'PLabc123', title: { simpleText: 'Duplicate' } } },
                    { playlistAddToOptionRenderer: { playlistId: 'bad id!', title: { simpleText: 'Rejected' } } }
                ]
            }
        }]
    };
    assert.deepEqual(InnertubeSession.readSaveTargets(response), [
        { playlistId: 'WL', title: 'Watch later', hasAll: false },
        { playlistId: 'PLabc123', title: 'Road trip', hasAll: true }
    ]);
    assert.deepEqual(InnertubeSession.readSaveTargets({ unexpected: true }), []);
});

test('saving sends one signed edit_playlist request with ACTION_ADD_VIDEO actions', async () => {
    const requests = [];
    const fetchImpl = async (url, init) => {
        requests.push({ url, init });
        return Response.json({ status: 'STATUS_SUCCEEDED' });
    };
    const options = { doc: signedIn, apiKey: '0123456789abcdefghij', clientVersion: '2.20261231.00.00', fetchImpl };
    const saved = await InnertubeSession.addVideos('PLabc123', ['videoA12345', 'videoB12345', 'videoA12345', 'short'], options);

    assert.equal(saved, 2);
    assert.equal(requests.length, 1);
    const [{ url, init }] = requests;
    assert.equal(url, 'https://www.youtube.com/youtubei/v1/browse/edit_playlist?key=0123456789abcdefghij');
    assert.equal(init.method, 'POST');
    assert.equal(init.credentials, 'include');
    assert.match(init.headers.Authorization, /^SAPISIDHASH \d+_[0-9a-f]{40}_u$/);
    assert.deepEqual(JSON.parse(init.body), {
        context: { client: { clientName: 'WEB', clientVersion: '2.20261231.00.00' } },
        playlistId: 'PLabc123',
        actions: [
            { action: 'ACTION_ADD_VIDEO', addedVideoId: 'videoA12345' },
            { action: 'ACTION_ADD_VIDEO', addedVideoId: 'videoB12345' }
        ]
    });

    await assert.rejects(
        InnertubeSession.addVideos('PLabc123', ['videoA12345'], { ...options, fetchImpl: async () => Response.json({ status: 'STATUS_FAILED' }) }),
        /did not save/
    );
    await assert.rejects(
        InnertubeSession.addVideos('PLabc123', ['videoA12345'], { ...options, fetchImpl: async () => new Response('', { status: 401 }) }),
        /HTTP 401/
    );
});
