import test from 'node:test';import assert from 'node:assert/strict';import {validatePayload,nextRevision} from '../lib/snapshot.mjs';
const valid=JSON.stringify({workspace:'Personal',workspaces:{Personal:{}},logs:[],skills:[],goals:[],saved:[]});
test('valid private snapshot',()=>assert.equal(validatePayload(valid),valid));
test('reject invalid shape',()=>assert.throws(()=>validatePayload('{}')));
test('reject oversized payload',()=>assert.throws(()=>validatePayload('x'.repeat(800001))));
test('revision increases',()=>assert.equal(nextRevision(3,3),4));
test('reject conflicting revision',()=>assert.throws(()=>nextRevision(2,3)));
