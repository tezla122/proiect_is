@REM Maven Wrapper startup batch script
@REM --------------------------------------------------------------------------
@setlocal

@set WRAPPER_JAR="%~dp0\.mvn\wrapper\maven-wrapper.jar"
@set WRAPPER_URL="https://repo.maven.apache.org/maven2/org/apache/maven/wrapper/maven-wrapper/3.2.0/maven-wrapper-3.2.0.jar"
@set MAVEN_PROJECTBASEDIR=%~dp0

@REM If the wrapper jar doesn't exist, download it
@if not exist %WRAPPER_JAR% (
    powershell -Command "Invoke-WebRequest -Uri %WRAPPER_URL% -OutFile %WRAPPER_JAR%"
)

@REM Find java.exe
@if defined JAVA_HOME goto findJavaFromJavaHome

@set JAVA_EXE=java.exe
@goto execute

:findJavaFromJavaHome
@set JAVA_EXE=%JAVA_HOME%\bin\java.exe

:execute
@REM Download Maven if not cached
@set MAVEN_HOME=%USERPROFILE%\.m2\wrapper\dists\apache-maven-3.9.6
@if not exist "%MAVEN_HOME%\bin\mvn.cmd" (
    echo Downloading Maven 3.9.6...
    powershell -Command "New-Item -ItemType Directory -Path '%MAVEN_HOME%' -Force | Out-Null; $zip='%TEMP%\maven.zip'; Invoke-WebRequest -Uri 'https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.9.6/apache-maven-3.9.6-bin.zip' -OutFile $zip; Expand-Archive -Path $zip -DestinationPath '%MAVEN_HOME%\..'; Remove-Item $zip"
    @REM After extraction, Maven is in apache-maven-3.9.6 subfolder
)

@set MAVEN_CMD="%MAVEN_HOME%\bin\mvn.cmd"
@if exist %MAVEN_CMD% (
    %MAVEN_CMD% %*
) else (
    echo Maven not found. Please install Maven or set JAVA_HOME and try again.
    echo You can install Maven via: winget install Apache.Maven
    exit /b 1
)
