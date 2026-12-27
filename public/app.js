
// ==========================================
// TASKBOARDPRO - APP JAVASCRIPT
// API CONFIGURATION & AUTHENTICATION
// ==========================================

const API_URL = "/api";

// ==========================================
// SHOW FORM MESSAGE
// ==========================================

function showFormMessage(element, message, color) {
    if (!element) return;

    element.textContent = message;
    element.style.color = color;
}

// ==========================================
// SAFE API RESPONSE HANDLER
// ==========================================

async function handleApiResponse(response) {
    const responseText = await response.text();

    let data;

    try {
        data = responseText ? JSON.parse(responseText) : {};
    } catch (error) {
        console.error("Invalid API response:", responseText);

        throw new Error(
            `Server returned an invalid response (HTTP ${response.status}). Check the API route in server.js.`
        );
    }

    if (!response.ok) {
        throw new Error(
            data.message ||
            data.error ||
            `Request failed. HTTP ${response.status}`
        );
    }

    return data;
}

// ==========================================
// REGISTER
// ==========================================

const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const name = document.getElementById("fullName").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const confirmPassword =
            document.getElementById("confirmPassword").value;

        const formMessage = document.getElementById("formMessage");

        const submitButton = registerForm.querySelector(
            'button[type="submit"]'
        );

        if (!name || !email || !password || !confirmPassword) {
            showFormMessage(
                formMessage,
                "Please fill in all fields.",
                "#dc2626"
            );
            return;
        }

        if (password !== confirmPassword) {
            showFormMessage(
                formMessage,
                "Passwords do not match.",
                "#dc2626"
            );
            return;
        }

        if (password.length < 8) {
            showFormMessage(
                formMessage,
                "Password must be at least 8 characters.",
                "#dc2626"
            );
            return;
        }

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Creating Account...";
        }

        showFormMessage(
            formMessage,
            "Creating your account...",
            "#7138d7"
        );

        try {
            const response = await fetch(`${API_URL}/register`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name,
                    email,
                    password
                })
            });

            const data = await handleApiResponse(response);

            showFormMessage(
                formMessage,
                data.message ||
                "Account created successfully! Redirecting to login...",
                "#15803d"
            );

            registerForm.reset();

            setTimeout(() => {
                window.location.href = "/login.html";
            }, 1500);

        } catch (error) {
            console.error("Registration error:", error);

            showFormMessage(
                formMessage,
                error.message || "Registration failed. Please try again.",
                "#dc2626"
            );

        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "Create Account";
            }
        }
    });
}

// ==========================================
// LOGIN
// ==========================================

const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        const formMessage = document.getElementById("formMessage");

        const submitButton = loginForm.querySelector(
            'button[type="submit"]'
        );

        if (!email || !password) {
            showFormMessage(
                formMessage,
                "Please enter your email and password.",
                "#dc2626"
            );
            return;
        }

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Signing In...";
        }

        showFormMessage(
            formMessage,
            "Signing you in...",
            "#7138d7"
        );

        try {
            const response = await fetch(`${API_URL}/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email,
                    password
                })
            });

            const data = await handleApiResponse(response);

            if (!data.token || !data.user) {
                throw new Error(
                    "Login response is missing authentication details."
                );
            }

            // SAVE AUTHENTICATION DETAILS

            localStorage.setItem("token", data.token);

            localStorage.setItem(
                "user",
                JSON.stringify(data.user)
            );

            showFormMessage(
                formMessage,
                "Login successful! Redirecting...",
                "#15803d"
            );

            setTimeout(() => {
                window.location.href = "/dashboard.html";
            }, 700);

        } catch (error) {
            console.error("Login error:", error);

            showFormMessage(
                formMessage,
                error.message || "Login failed. Please try again.",
                "#dc2626"
            );

        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "Login";
            }
        }
    });
}
