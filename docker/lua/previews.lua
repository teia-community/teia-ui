local _M = {}
local cjson = require "cjson"
local str = require "resty.string"
local hmac = require "hmac"

local IMGPROXY_KEY = os.getenv("IMGPROXY_KEY") or ''
local IMGPROXY_SALT = os.getenv("IMGPROXY_SALT") or ''
local IMGPROXY_URL = os.getenv("VITE_IMGPROXY") or ''

local DEFAULT_IMAGE = 'https://teia.art/teia_avatar.png'
local IPFS_GATEWAY = os.getenv("IPFS_GATEWAY") or "https://nftstorage.link/ipfs/"

function _M.getInfoForCID(cid)
    local res = ngx.location.capture('/ipfs/', {
        method = ngx.HTTP_HEAD,
        vars = {cid = cid},
    })
    return res.header
end

local ATTR_ESCAPES = { ['"'] = '&quot;', ["'"] = '&#39;', ['<'] = '&lt;', ['>'] = '&gt;' }

function _M.clean(input)
    return ngx.re.gsub(input, '"', '')
end

-- For fields that can be empty: ngx.null is truthy and not a string
function _M.text(input)
    return type(input) == 'string' and _M.clean(input) or ''
end

-- Attribute-context escaping for the meta tags. Deliberately separate from _M.clean:
-- clean()'s output feeds getImgproxyURL's HMAC input, so it must stay byte-identical.
function _M.escapeAttr(input)
    return (ngx.re.gsub(input, "[\"'<>]", function(m) return ATTR_ESCAPES[m[0]] end, 'jo'))
end

function _M.fromhex(str)
    return (str:gsub('..', function (cc)
        return string.char(tonumber(cc, 16))
    end))
end

function _M.getImgproxyURL(input)
    if IMGPROXY_KEY ~= '' and IMGPROXY_SALT ~= '' then
        local KEY = _M.fromhex(IMGPROXY_KEY)
        local SALT = _M.fromhex(IMGPROXY_SALT)

        local hmac_sha256 = hmac:new(KEY, hmac.ALGOS.SHA256)
        hmac_sha256:update(SALT)
        hmac_sha256:update(input)

        local mac = hmac_sha256:final()  -- binary mac
        local base64 = ngx.encode_base64(mac)

        local result = ngx.re.gsub(base64, "=+$", "")
        result = ngx.re.gsub(result, '\\+', "-")
        result = ngx.re.gsub(result, '/', "_")

        return IMGPROXY_URL .. '/' .. result .. input
    end
    return input
end

-- Only files on IPFS are signed: a profile picture can be any address.
function _M.getSignedURL(options, source)
    if ngx.re.find(source, '^(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{58,})(/[\\w.-]+)*$', 'jo')
        and not source:find('..', 1, true) then
        return _M.getImgproxyURL(options .. '/plain/' .. source)
    end
end

function _M.findProfileDetails(search)
    local res = ngx.location.capture('/teztok/', {
        method = ngx.HTTP_POST,
        body = '{"query":"query findProfileDetails {teia_users(where: {_or: [{user_address: {_eq: \\"' .. search .. '\\"}},{name: {_eq: \\"' .. search .. '\\"}},]},limit: 1) {user_address name metadata {data}}}"}',
    })
    -- ngx.log(ngx.ERR, "findProfileDetails: ", res.body)
    local data = table.remove(cjson.decode(res.body)['data']['teia_users'])
    local profile = {}
    profile['id'] = _M.clean(data['user_address'])
    profile['artist_address'] = _M.clean(data['user_address'])
    local metadata = type(data['metadata']) == 'table' and data['metadata']['data']
    metadata = type(metadata) == 'table' and metadata or {}
    profile['name'] = _M.text(data['name'])
    if profile['name'] == '' then profile['name'] = profile['id'] end
    profile['description'] = _M.text(metadata['description'])
    profile['image'] = _M.text(metadata['identicon'])
    if profile['image'] == '' then profile['image'] = DEFAULT_IMAGE end
    profile['type'] = 'profile'
    profile['mime_type'] = ''
    return profile
end

function _M.findTokenDetails(search)
    local res = ngx.location.capture('/teztok/', {
        method = ngx.HTTP_POST,
        body = '{"query":"query findTokenDetails {  token: tokens_by_pk(token_id: \\"'.. search .. '\\", fa2_address: \\"KT1RJ6PbjHpwc3M5rw5s2Nbmefwbuwbdxton\\") { token_id name description display_uri artifact_uri artist_address mime_type teia_meta { preview_uri }}}"}',
    })
    -- ngx.log(ngx.ERR, "findTokenDetails: ", res.body)
    local data = cjson.decode(res.body)['data']['token']
    local token = {}
    token['id'] = _M.clean(data['token_id'])
    token['name'] = _M.text(data['name'])
    if token['name'] == '' then token['name'] = 'OBJKT#' .. token['id'] end
    token['description'] = _M.text(data['description'])
    token['image'] = (data['display_uri'] ~= ngx.null and _M.clean(data['display_uri']) or _M.clean(data['artifact_uri']))
    token['artist_address'] = data['artist_address']
    token['mime_type'] = data['mime_type']
    token['preview_uri'] = (data['teia_meta']['preview_uri'] ~= ngx.null and _M.clean(data['teia_meta']['preview_uri']) or ngx.null)
    token['type'] = 'token'
    return token
end

function _M.injectOpenGraphTags(body, info)
    -- cleanup old meta tags, [^>] keeps each match inside one tag
    body = ngx.re.gsub(body, '<meta\\s[^>]*?(property="og:|name="(twitter:|description"))[^>]*>\\s*', '', 'jo')

    -- the proxy in front handles https
    local url = (ngx.var.http_x_forwarded_proto or ngx.var.scheme) .. '://' .. ngx.var.host
    local source = ngx.re.sub(info['image'], 'ipfs://', '')
    local image

    if info['type'] == 'profile' then
        image = _M.getSignedURL('/rs:fit:640:0:false/format:webp', source)
        local content_type = image and _M.getInfoForCID(source)['Content-Type']
        if content_type == 'video/mp4' or content_type == 'image/gif' then
            image = _M.getSignedURL('/rs:fit:320:0:false/format:gif', source)
        end
    else
        if info['preview_uri'] ~= ngx.null then
            image = IMGPROXY_URL .. info['preview_uri']
        end
        if info['mime_type'] ~= ngx.null and (info['mime_type'] == 'video/mp4' or info['mime_type'] == 'image/gif') then
            image = _M.getSignedURL('/rs:fit:320:0:false/format:gif', source)
        end
    end

    if not image then
        image = info['image']
    end

    local openGraphTags = '' ..
        '<meta name="description" content="' .. _M.escapeAttr(info['mime_type'] == 'text/plain' and '' or info['description']) .. '" />' ..
        '<meta property="og:type" content="website" />' ..
        '<meta property="og:title" content="' .. _M.escapeAttr(info['name']) .. '" />' ..
        '<meta property="og:description" content="' .. _M.escapeAttr(info['mime_type'] == 'text/plain' and '' or info['description']) .. '" />' ..
        '<meta property="og:image" content="' .. _M.escapeAttr(info['image']) .. '" />' ..
        '<meta property="og:url" content="' .. _M.escapeAttr(url .. ngx.var.request_uri) .. '" />' ..
        '<meta name="twitter:card" content="summary_large_image" />' ..
        '<meta name="twitter:creator" content="@TeiaCommunity" />' ..
        '<meta name="twitter:title" content="' .. _M.escapeAttr(info['name']) .. '" />' ..
        '<meta name="twitter:description" content="' .. _M.escapeAttr(info['mime_type'] == 'text/plain' and '' or info['description']) .. '" />' ..
        '<meta name="twitter:image" content="' .. _M.escapeAttr(info['image']) .. '" />' ..
        '<meta property="fc:frame" content="vNext"/>' ..
        '<meta property="fc:frame:image" content="' .. _M.escapeAttr(image) .. '"/>' ..
        '<meta property="fc:frame:image:aspect_ratio" content="1:1"/>'

    if info['type'] == 'token' then
        openGraphTags = openGraphTags ..
        '<meta name="fc:frame:button:1" content="Collect on Teia"/>' ..
        '<meta name="fc:frame:button:1:action" content="link"/>' ..
        '<meta name="fc:frame:button:1:target" content="' .. _M.escapeAttr(url .. ngx.var.request_uri) .. '"/>' ..
        '<meta name="fc:frame:button:2" content="Visit artist profile"/>' ..
        '<meta name="fc:frame:button:2:action" content="link"/>' ..
        '<meta name="fc:frame:button:2:target" content="' .. _M.escapeAttr(url .. '/tz/' .. info['artist_address']) .. '"/>'
    else
        openGraphTags = openGraphTags ..
        '<meta name="fc:frame:button:1" content="Visit artist profile"/>' ..
        '<meta name="fc:frame:button:1:action" content="link"/>' ..
        '<meta name="fc:frame:button:1:target" content="' .. _M.escapeAttr(url .. '/tz/' .. info['artist_address']) .. '"/>'
    end
    
    openGraphTags = ngx.re.gsub(openGraphTags, 'ipfs://', IPFS_GATEWAY)
    -- Not gsub: a % in a name or description is special in its replacement
    local _, head = body:find('<head>', 1, true)
    if head then
        return body:sub(1, head) .. openGraphTags .. body:sub(head + 1)
    end
    return body
end

-- The page with the tags of one token or profile, or as it is when that fails
function _M.addPreview(body, findDetails, search)
    local ok, content = pcall(function()
        return _M.injectOpenGraphTags(body, findDetails(search))
    end)
    return ok and content or body
end

return _M
