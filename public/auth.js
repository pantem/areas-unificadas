// Authentication handling for the frontend
window.auth = {
    // Token key in localStorage
    TOKEN_KEY: 'unificacion_token',

    // Save token to localStorage
    saveToken: function(token) {
        localStorage.setItem(this.TOKEN_KEY, token);
    },

    // Get token from localStorage
    getToken: function() {
        return localStorage.getItem(this.TOKEN_KEY);
    },

    // Remove token from localStorage
    removeToken: function() {
        localStorage.removeItem(this.TOKEN_KEY);
    },

    // Check if user is authenticated (has a token)
    isAuthenticated: function() {
        return !!this.getToken();
    },

    // Login user
    login: function(username, password, area) {
        const loginData = {
            username: username,
            password: password
        };
        // Only include area if provided (for area_user)
        if (area) {
            loginData.area = area;
        }

        return fetch('/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(loginData)
        })
        .then(response => {
            if (!response.ok) {
                return response.json().then(err => { throw err; });
            }
            return response.json();
        })
        .then(data => {
            // Save the token
            this.saveToken(data.token);
            return data;
        });
    },

    // Logout user
    logout: function() {
        this.removeToken();
        // Optionally, you could call a logout endpoint on the backend
        // but for now, just removing the token is enough
    }
};