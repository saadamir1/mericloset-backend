const { expressjwt: jwt } = require('express-jwt');

function authJwt() {
    const secret = process.env.JWT_SECRET;
    const api = process.env.API_URL || '/api/v1';
    return jwt({
        secret,
        algorithms: ['HS256'],
        isRevoked: isRevoked
    }).unless({
        path: [
            { url: new RegExp(`${api}/products(.*)`), methods: ['GET', 'OPTIONS'] },
            { url: new RegExp(`${api}/brands(.*)`), methods: ['GET', 'OPTIONS'] },
            { url: new RegExp(`${api}/categories(.*)`), methods: ['GET', 'OPTIONS'] },
            { url: new RegExp(`${api}/intelligence(.*)`), methods: ['GET', 'POST', 'OPTIONS'] },
            { url: new RegExp(`${api}/chat(.*)`), methods: ['POST', 'OPTIONS'] },
            { url: new RegExp(`${api}/feedback(.*)`), methods: ['POST', 'GET', 'OPTIONS'] },
            `${api}/users/login`,
            `${api}/users/register`,
            `${api}/users/register-brand`,
            { url: /\/uploads(.*)/, methods: ['GET', 'OPTIONS'] },
            { url: /\/create-checkout-session/, methods: ['POST', 'OPTIONS'] },
            { url: /\/billing\/webhook/, methods: ['POST', 'OPTIONS'] },
            { url: new RegExp(`${api}/billing/plan`), methods: ['GET', 'OPTIONS'] },
            { url: new RegExp(`${api}/products/featured`), methods: ['GET', 'OPTIONS'] },
            { url: /\/cash-order/, methods: ['POST', 'OPTIONS'] },
            { url: /\/wishlist-cash-order/, methods: ['POST', 'OPTIONS'] },
            { url: /^\/$/, methods: ['GET'] },
            { url: /^\/health$/, methods: ['GET'] },
        ]
    });
}

/**
 * express-jwt v8 passes token payload as req.auth; isRevoked gets (req, token)
 * where token.payload holds { userId, role }.
 */
async function isRevoked(req, token) {
    const payload = token?.payload || token;
    if (!payload?.role) return true;
    // Do not revoke valid signed tokens; role checks happen in route middleware
    return false;
}

module.exports = authJwt;
