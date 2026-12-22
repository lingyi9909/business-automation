import { createHash, createPublicKey, verify } from 'node:crypto';
import { realpathSync, lstatSync } from 'node:fs';
import { resolve, join, relative, isAbsolute, sep } from 'node:path';
import { fail } from './types.js';
import { configDigest, identifier, readLimited, validateConfig } from './config.js';
function digest(bytes) { return createHash('sha256').update(bytes).digest('hex'); }
function inspect(configBytes, releaseBytes) {
    const config = validateConfig(JSON.parse(configBytes.toString('utf8')));
    const r = JSON.parse(releaseBytes.toString('utf8'));
    if (!r || typeof r !== 'object' || Array.isArray(r) || Object.keys(r).length !== 5 || r.status !== 'RELEASED' || r.businessType !== config.businessType || r.version !== config.version || r.environment !== config.environment || r.sha256 !== digest(configBytes))
        fail('CONFIG_INVALID', '配置未发布或摘要不匹配');
    return { config, contentDigest: r.sha256 };
}
// 仅用于诊断两个文件的一致性，不赋予可信身份，绝不能作为正式执行的许可。
export function inspectReleaseDigest(configPath, releasePath) {
    if (realpathSync(configPath) === realpathSync(releasePath))
        fail('CONFIG_INVALID', '配置与发布清单不能为同一文件');
    return inspect(readLimited(configPath), readLimited(releasePath)).config;
}
// 仅由未来受保护的启动层初始化；业务参数不能指定根目录或公钥。
// 预览版不提供该启动层的 CLI，也不开放正式执行。ACL、密钥分发及运行身份仍待验证。
export function createReleaseVerifier(policy) {
    if (!isAbsolute(policy.root))
        fail('CONFIG_INVALID', '发布根目录必须为绝对路径');
    const root = realpathSync(policy.root), key = createPublicKey(policy.publicKeyPem);
    if (key.asymmetricKeyType !== 'ed25519')
        fail('CONFIG_INVALID', '仅支持 Ed25519 发布签名');
    function file(parts) {
        let p = root;
        for (const part of parts) {
            p = join(p, part);
            const st = lstatSync(p);
            if (st.isSymbolicLink())
                fail('CONFIG_INVALID', '发布目录禁止符号链接');
        }
        const actual = realpathSync(p), rel = relative(root, actual);
        if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel) || actual !== resolve(p))
            fail('CONFIG_INVALID', '发布路径越界');
        return readLimited(actual);
    }
    return Object.freeze({ verify(businessType, version) {
            const parts = [identifier(businessType), identifier(version)];
            const release = file([...parts, 'release.json']), signature = file([...parts, 'release.sig']);
            const s = signature.toString('utf8').trim();
            if (!/^[A-Za-z0-9+/]{86}==$/.test(s) || !verify(null, release, key, Buffer.from(s, 'base64')))
                fail('CONFIG_INVALID', '发布签名不可信');
            const { config, contentDigest } = inspect(file([...parts, 'config.json']), release);
            if (config.businessType !== businessType || config.version !== version)
                fail('CONFIG_INVALID', '发布标识不匹配');
            return Object.freeze({ config, contentDigest, configDigest: configDigest(config), signatureVerified: true });
        } });
}
