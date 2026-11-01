FROM php:8.2-apache

# pdo_mysql is required for the app; mbstring is used by the validator.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libonig-dev \
    && docker-php-ext-install pdo pdo_mysql mbstring \
    && a2enmod rewrite \
    && rm -rf /var/lib/apt/lists/*

# Serve only Backend/public, and allow public/.htaccess to handle API routing.
COPY apache-vhost.conf /etc/apache2/sites-available/000-default.conf

# Suppress Apache's "could not reliably determine FQDN" startup warning.
RUN echo "ServerName localhost" > /etc/apache2/conf-available/servername.conf \
    && a2enconf servername

WORKDIR /var/www/html
COPY . /var/www/html

EXPOSE 80
