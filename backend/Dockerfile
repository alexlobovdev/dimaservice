FROM php:8.4-fpm-alpine
RUN apk add --no-cache libpq && apk add --no-cache --virtual .build $PHPIZE_DEPS postgresql-dev && docker-php-ext-install pdo_pgsql && apk del .build
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
WORKDIR /app
COPY composer.* ./
RUN composer install --no-dev --prefer-dist --no-interaction --no-autoloader
COPY . .
RUN mkdir -p bootstrap/cache storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs && composer dump-autoload -o && chown -R www-data:www-data storage bootstrap/cache
USER www-data
