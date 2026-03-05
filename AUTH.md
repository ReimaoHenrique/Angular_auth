# Dependências e Autenticação (Angular)

Este documento descreve as dependências principais do front-end e o fluxo de autenticação com access token e refresh token.

## Dependências principais

- Angular 21 (`@angular/core`, `@angular/common`, `@angular/router`, `@angular/forms`)
- Angular Material 21 (`@angular/material`, `@angular/cdk`)
- RxJS 7 (`rxjs`)
- Express 5 (usado no SSR)

Fonte: `package.json`.

## Visão geral do fluxo de autenticação

A autenticação é gerenciada por `AuthService`, que mantém o estado em memória via `signal` e persiste em `localStorage` quando disponível (no browser). No SSR, o acesso ao storage é protegido para evitar erro.

Arquivos principais:
- `src/app/auth.service.ts`
- `src/app/pages/home/home.component.ts`
- `src/app/pages/profile/profile.component.ts`
- `src/app/pages/profile/profile.component.html`

## Estrutura do estado de autenticação

`AuthState` contém:
- `email`
- `accessToken`
- `refreshToken`

O estado é persistido com a chave `portal_auth` no `localStorage`.

## Login (access + refresh)

1. O usuário informa `email` e `password` no formulário do `HomeComponent`.
2. O `AuthService.signIn()` faz POST em `https://auth-service-gilt.vercel.app/auth/login`.
3. A resposta retorna `accessToken` e `refreshToken`.
4. O serviço persiste o estado localmente e expõe `authState` para a UI.

## Refresh do token

1. O `ProfileComponent` chama `AuthService.refresh()`.
2. O serviço lê o `refreshToken` do estado atual.
3. Faz POST em `https://auth-service-gilt.vercel.app/auth/refresh` com `{ refreshToken }`.
4. A resposta atualiza `accessToken` e `refreshToken` e persiste novamente.

## Logout

`AuthService.signOut()` limpa o estado e remove `portal_auth` do `localStorage`.

## Observações importantes

- O armazenamento em `localStorage` só é usado no browser. Em SSR, o serviço ignora o storage para evitar erros.
- `authState` é um `signal` somente leitura e pode ser consumido pela UI com `authState()`.
- O token não é adicionado automaticamente em headers; se precisar de chamadas autenticadas, será necessário um `HttpInterceptor`.

